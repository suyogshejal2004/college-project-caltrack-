const fs = require('fs');
const path = require('path');

const localesDir = path.join(__dirname, 'src/i18n/locales');
const files = fs.readdirSync(localesDir).filter(f => f.endsWith('.json'));

const updates = {
  ContributorHub: {
    step3Title: 'Earn AI Credits',
    step3Desc: 'Get AI Credits granted directly by the admin team to use across the app!',
    shakeTip: 'Pro Tip: Shake your phone anywhere in the app to report a bug instantly!'
  },
  ContributorRewards: {
    aiCredits: '🤖 AI Credits Balance',
    bugsSubmitted: 'Submitted Bugs',
    validBugs: 'Valid',
    majorBugs: 'Major',
    criticalBugs: 'Critical',
    bugRecognition: 'Bug Recognition',
    creditExplanation: 'AI Credits are granted by the CalTrack AI team when bug reports help improve the app.'
  },
  ReportModal: {
    fillFields: 'Please fill out both title and description.',
    submitFailed: 'Failed to submit report. Please try again.',
    thankYou: 'Thank You!',
    bugSubmitted: 'Your bug report has been submitted.',
    featureSubmitted: 'Your feature request has been submitted.',
    reviewMessage: 'Our team will check if this bug is valid. If so, we will increase your AI Credit balance!',
    reportBugTitle: 'Report a Bug',
    suggestFeatureTitle: 'Suggest a Feature',
    titleLabel: 'Title',
    bugPlaceholder: 'What went wrong?',
    featurePlaceholder: 'Feature idea',
    descLabel: 'Description',
    bugDescPlaceholder: 'Please describe the issue and how to reproduce it...',
    featureDescPlaceholder: 'Describe how this feature would work...',
    attachedScreenshot: 'Attached Screenshot',
    metadataNote: 'Technical device metadata will be included to help us investigate.'
  },
  Home: {
    shakeAnnounceTitle: 'Help us improve!',
    shakeAnnounceDesc: 'Shake your phone anywhere to report a bug & earn AI Credits.',
    hideBannerTitle: 'Hide Announcement',
    hideBannerDesc: 'Would you like us to remind you later, or hide this permanently?',
    remindLater: 'Remind Me Later',
    dontShowAgain: "Don't Show Again"
  },
  review: {
    title: 'Enjoying CalTrack AI?',
    description: 'Your support helps us improve calorie tracking, AI features, and health tools for everyone.\n\nIf you’re enjoying the app, please consider leaving a review on Google Play.',
    rateNow: 'Rate Now',
    maybeLater: 'Maybe Later'
  }
};

files.forEach(file => {
  const filePath = path.join(localesDir, file);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

  if (!data.ContributorHub) data.ContributorHub = {};
  if (!data.ContributorRewards) data.ContributorRewards = {};
  if (!data.ReportModal) data.ReportModal = {};
  if (!data.Home) data.Home = {};

  Object.assign(data.ContributorHub, updates.ContributorHub);
  Object.assign(data.ContributorRewards, updates.ContributorRewards);
  Object.assign(data.ReportModal, updates.ReportModal);
  
  if (updates.Home) {
    Object.assign(data.Home, updates.Home);
  }

  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  console.log('Updated ' + file);
});
