/**
 * emailService — Nodemailer-based certificate email delivery.
 */

const nodemailer = require('nodemailer');
const { generateCertificate, buildFilename } = require('./pdfService');
const { generateCertId } = require('./certIdService');
const logService = require('./logService');

/** @type {Map<string, { paused: boolean, cancelled: boolean }>} */
const jobStates = new Map();

/**
 * Create a Nodemailer transporter from environment config.
 * @returns {import('nodemailer').Transporter}
 */
function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.sendgrid.net',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: false,
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
  });
}

/**
 * Build the HTML email body for a certificate delivery.
 *
 * @param {Object} participant
 * @param {string} certId
 * @param {string} filename
 * @returns {string} HTML string
 */
function buildEmailHtml(participant, certId, filename) {
  const firstName = (participant.full_name || 'Participant').split(' ')[0];
  const track = participant.track || 'your programme';
  const duration = participant.duration || '';
  const issueDate = participant.issue_date || participant.date || new Date().toLocaleDateString('en-IN');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your Genzis Certificate</title>
</head>
<body style="margin:0;padding:0;background:#F5F0FF;font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F5F0FF;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(107,33,168,0.12);">

          <!-- Header -->
          <tr>
            <td style="background:#6B21A8;padding:28px 40px;text-align:center;">
              <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-0.01em;">
                🎓 Genzis Certificate Engine
              </h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 40px;">
              <p style="margin:0 0 16px;font-size:18px;font-weight:600;color:#111827;">
                Congratulations, ${firstName}!
              </p>
              <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.6;">
                We're thrilled to share your certificate of completion for
                <strong style="color:#6B21A8;">${track}</strong>${duration ? ` (${duration})` : ''}.
                This certificate recognises your dedication and hard work.
              </p>
              <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
                Your certificate is attached to this email as a PDF. You can download, print, or share it on LinkedIn.
              </p>

              <!-- Certificate details box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#F5F0FF;border:1px solid #D8B4FE;border-radius:8px;margin-bottom:24px;">
                <tr>
                  <td style="padding:20px 24px;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:#6B21A8;">Certificate Details</p>
                    <table cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:13px;color:#6B7280;padding-right:12px;padding-bottom:6px;">Recipient</td>
                        <td style="font-size:13px;color:#111827;font-weight:500;padding-bottom:6px;">${participant.full_name}</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#6B7280;padding-right:12px;padding-bottom:6px;">Programme</td>
                        <td style="font-size:13px;color:#111827;font-weight:500;padding-bottom:6px;">${track}</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#6B7280;padding-right:12px;padding-bottom:6px;">Issue Date</td>
                        <td style="font-size:13px;color:#111827;font-weight:500;padding-bottom:6px;">${issueDate}</td>
                      </tr>
                      <tr>
                        <td style="font-size:13px;color:#6B7280;padding-right:12px;">Certificate ID</td>
                        <td style="font-size:13px;color:#6B21A8;font-weight:600;font-family:monospace;">${certId}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p style="margin:0;font-size:14px;color:#6B7280;line-height:1.6;">
                Keep learning and building. We're proud of what you've achieved.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#F9FAFB;border-top:1px solid #E5E7EB;padding:20px 40px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#9CA3AF;">
                This certificate was issued by <strong style="color:#6B21A8;">Genzis</strong> · certificates@genzis.in
              </p>
              <p style="margin:6px 0 0;font-size:11px;color:#D1D5DB;">
                Certificate ID: ${certId} · Issued: ${issueDate}
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Build the plain-text fallback for the email.
 */
function buildEmailText(participant, certId) {
  const firstName = (participant.full_name || 'Participant').split(' ')[0];
  return `Congratulations, ${firstName}!

Your certificate of completion for ${participant.track || 'your programme'} is attached.

Certificate Details:
  Recipient:      ${participant.full_name}
  Programme:      ${participant.track || ''}
  Issue Date:     ${participant.issue_date || new Date().toLocaleDateString('en-IN')}
  Certificate ID: ${certId}

Keep learning and building. We're proud of what you've achieved.

— Genzis Team
certificates@genzis.in
`;
}

/**
 * Send a single certificate email.
 *
 * @param {Object} participant
 * @param {Buffer} pdfBuffer
 * @param {string} certId
 * @returns {Promise<{ success: boolean, smtpCode?: number, error?: string }>}
 */
async function sendCertificate(participant, pdfBuffer, certId) {
  const transporter = createTransporter();
  const filename = buildFilename(certId, participant.full_name);
  const firstName = (participant.full_name || 'Participant').split(' ')[0];

  const mailOptions = {
    from: process.env.SMTP_FROM || 'certificates@genzis.in',
    to: participant.email,
    subject: `Your Genzis Certificate is here, ${firstName}! 🎓`,
    text: buildEmailText(participant, certId),
    html: buildEmailHtml(participant, certId, filename),
    attachments: [
      {
        filename,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    const smtpCode = info.response ? parseInt(info.response.slice(0, 3), 10) : 250;
    return { success: true, smtpCode };
  } catch (err) {
    const smtpCode = err.responseCode || err.code || 500;
    return { success: false, smtpCode, error: err.message };
  }
}

/**
 * Bulk send certificates for all participants.
 * Yields progress events as an async generator.
 *
 * @param {Object[]} participants
 * @param {string} templateImagePath
 * @param {string|Object} canvasJSON
 * @param {string} jobId
 * @yields {{ index: number, total: number, participant: Object, status: string, certId: string }}
 */
async function* bulkSend(participants, templateImagePath, canvasJSON, jobId) {
  // Initialise job state
  jobStates.set(jobId, { paused: false, cancelled: false });

  // Deduplicate by email
  const seen = new Set();
  const deduped = [];
  for (const p of participants) {
    const email = (p.email || '').toLowerCase().trim();
    if (!email) {
      console.warn(`[bulkSend] Skipping participant with no email: ${p.full_name}`);
      continue;
    }
    if (seen.has(email)) {
      console.warn(`[bulkSend] Duplicate email skipped: ${email}`);
      continue;
    }
    seen.add(email);
    deduped.push(p);
  }

  const total = deduped.length;

  for (let i = 0; i < deduped.length; i++) {
    const state = jobStates.get(jobId);
    if (state?.cancelled) {
      yield { index: i, total, participant: deduped[i], status: 'cancelled', certId: '' };
      break;
    }

    // Pause support: wait until unpaused
    while (state?.paused) {
      await new Promise((r) => setTimeout(r, 500));
    }

    const participant = deduped[i];
    const certId = generateCertId();

    // Write pending entry
    logService.writeBack({
      name: participant.full_name,
      email: participant.email,
      track: participant.track,
      certId,
      status: 'pending',
      jobId,
    });

    yield { index: i, total, participant, status: 'pending', certId };

    try {
      // Generate PDF
      const participantData = {
        ...participant,
        certificate_id: certId,
        issue_date: participant.issue_date || new Date().toLocaleDateString('en-IN'),
      };

      console.log(`[bulkSend] Generating PDF for ${participant.full_name} (${certId})`);
      const pdfBuffer = await generateCertificate(
        templateImagePath,
        canvasJSON,
        participantData
      );
      console.log(`[bulkSend] PDF generated (${pdfBuffer.length} bytes), sending email to ${participant.email}`);

      // Send email
      const result = await sendCertificate(participant, pdfBuffer, certId);
      console.log(`[bulkSend] Email result for ${participant.email}:`, result);

      if (result.success) {
        logService.updateStatus(certId, 'sent');
        yield { index: i + 1, total, participant, status: 'sent', certId };
      } else {
        logService.updateStatus(certId, 'failed', result.error);

        // Surface SMTP credential errors
        if (result.smtpCode === 535 || result.smtpCode === 534) {
          yield {
            index: i + 1,
            total,
            participant,
            status: 'failed',
            certId,
            error: `SMTP auth error (${result.smtpCode}): ${result.error}`,
            fatalError: true,
          };
          // Pause the job on credential errors
          const s = jobStates.get(jobId);
          if (s) s.paused = true;
          return;
        }

        yield {
          index: i + 1,
          total,
          participant,
          status: 'failed',
          certId,
          error: result.error,
        };
      }
    } catch (err) {
      logService.updateStatus(certId, 'failed', err.message);
      yield {
        index: i + 1,
        total,
        participant,
        status: 'failed',
        certId,
        error: err.message,
      };
    }
  }

  jobStates.delete(jobId);
}

/**
 * Cancel a running bulk send job.
 * @param {string} jobId
 */
function cancelJob(jobId) {
  const state = jobStates.get(jobId);
  if (state) state.cancelled = true;
}

/**
 * Pause/resume a running bulk send job.
 * @param {string} jobId
 * @param {boolean} paused
 */
function setJobPaused(jobId, paused) {
  const state = jobStates.get(jobId);
  if (state) state.paused = paused;
}

module.exports = { sendCertificate, bulkSend, cancelJob, setJobPaused };
