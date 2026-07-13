import React, { useState } from 'react';

/**
 * Dismissible inline error banner.
 *
 * @param {Object} props
 * @param {string} props.message - Error message to display
 * @param {() => void} [props.onDismiss] - Called when the user dismisses the banner
 * @param {boolean} [props.dismissible=true]
 */
export default function ErrorBanner({ message, onDismiss, dismissible = true }) {
  const [dismissed, setDismissed] = useState(false);

  if (!message || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  return (
    <div className="error-banner" role="alert" aria-live="assertive">
      <span className="error-banner__icon" aria-hidden="true">⚠️</span>
      <span className="error-banner__message">{message}</span>
      {dismissible && (
        <button
          className="error-banner__dismiss"
          onClick={handleDismiss}
          aria-label="Dismiss error"
        >
          ×
        </button>
      )}
    </div>
  );
}
