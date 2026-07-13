/**
 * Shared mock data for datasets and participants.
 * Used by both the datasets route and the certificates route.
 */

const MOCK_DATASETS = [
  { id: 'ds1', name: 'IoT & Hardware Cohort 2026', count: 12 },
  { id: 'ds2', name: 'Full-Stack Web Dev Bootcamp 2026', count: 10 },
  { id: 'ds3', name: 'AI/ML Foundations 2025', count: 8 },
  { id: 'ds-test', name: 'Test Dataset', count: 1 },
];

const MOCK_PARTICIPANTS = {
  ds1: [
    { full_name: 'Subrahmanyan Chandrasekhar', email: 'subrahmanyan.c@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Priya S', email: 'priya.s@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Abhishek Kumar Vishwakarma', email: 'abhishek.kv@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Meera Nair', email: 'meera.nair@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Rajesh Venkataraman Subramaniam', email: 'rajesh.vs@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Aisha Begum', email: 'aisha.b@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Karthikeyan Palaniswamy Murugesan', email: 'karthik.pm@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Divya Krishnamurthy', email: 'divya.k@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Om Prakash', email: 'om.p@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Santhosh Babu Ramalingam', email: 'santhosh.br@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Lakshmi Narayanan', email: 'lakshmi.n@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
    { full_name: 'Jai', email: 'jai@example.com', track: 'IoT & Hardware', duration: '6 months', issue_date: '15 June 2026' },
  ],
  ds2: [
    { full_name: 'Ananya Sharma', email: 'ananya.s@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Venkatesh Raghunathan Iyer', email: 'venkatesh.ri@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Pooja Mehta', email: 'pooja.m@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Arjun Balakrishnan Nambiar', email: 'arjun.bn@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Sneha Reddy', email: 'sneha.r@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Harish Chandra Bose', email: 'harish.cb@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Nithya', email: 'nithya@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Prashanth Kumar Gowda', email: 'prashanth.kg@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Kavitha Suresh', email: 'kavitha.s@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
    { full_name: 'Balachandran Thiruvenkatam Pillai', email: 'balachandran.tp@example.com', track: 'Full-Stack Web Dev', duration: '4 months', issue_date: '20 May 2026' },
  ],
  ds3: [
    { full_name: 'Deepika Patel', email: 'deepika.p@example.com', track: 'AI/ML Foundations', duration: '3 months', issue_date: '10 December 2025' },
    { full_name: 'Suresh Venkataraman', email: 'suresh.v@example.com', track: 'AI/ML Foundations', duration: '3 months', issue_date: '10 December 2025' },
    { full_name: 'Anu', email: 'anu@example.com', track: 'AI/ML Foundations', duration: '3 months', issue_date: '10 December 2025' },
    { full_name: 'Ramachandran Krishnaswamy Narayanan', email: 'ramachandran.kn@example.com', track: 'AI/ML Foundations', duration: '3 months', issue_date: '10 December 2025' },
    { full_name: 'Preethi Balaji', email: 'preethi.b@example.com', track: 'AI/ML Foundations', duration: '3 months', issue_date: '10 December 2025' },
    { full_name: 'Vikram Singh', email: 'vikram.s@example.com', track: 'AI/ML Foundations', duration: '3 months', issue_date: '10 December 2025' },
    { full_name: 'Mythili Sundaram', email: 'mythili.s@example.com', track: 'AI/ML Foundations', duration: '3 months', issue_date: '10 December 2025' },
    { full_name: 'Gopalakrishnan Venkatesh', email: 'gopalakrishnan.v@example.com', track: 'AI/ML Foundations', duration: '3 months', issue_date: '10 December 2025' },
  ],
  'ds-test': [
    { full_name: 'Aryan Gupta', email: 'aryansanatani01@gmail.com', track: 'Test Track', duration: '1 Week', issue_date: '25 May 2026' },
  ],
};

/**
 * Get participants for a dataset ID.
 * @param {string} datasetId
 * @returns {Object[]|null}
 */
function getMockParticipantsByDatasetId(datasetId) {
  return MOCK_PARTICIPANTS[datasetId] || null;
}

module.exports = { MOCK_DATASETS, MOCK_PARTICIPANTS, getMockParticipantsByDatasetId };
