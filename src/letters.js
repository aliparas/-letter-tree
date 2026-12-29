// ─────────────────────────────────────────────────────────────
//  THIS IS THE ONLY FILE YOU NEED TO EDIT.
//  Everything here is placeholder text. Swap in your own.
// ─────────────────────────────────────────────────────────────

export const to = 'Noor';
export const intro = ['Everything we said', 'grew into a tree'];

// The tree is made of these. Short lines work best, up to about 30 letters.
export const treeWords = [
  'I miss you', 'text me when you get home', 'did you eat?', 'five more minutes',
  'come back soon', 'I saved you the last one', 'look at the moon right now', 'you hang up first',
  'no, you hang up first', 'I got home safe', 'almost there', 'guess what happened today',
  'stay on the phone', 'good morning', 'sleep well', 'always you',
];

// Each entry is one letter hanging in the tree. 4 to 8 looks best.
//   label:    two short lines, written on the front
//   color:    the envelope colour. Light colours keep the label readable.
//   text:     the letter, one string per paragraph. About 70 words fit well.
//   photo:    a file inside public/photos. The words of the letter rebuild it. A square, bright photo works best.
//   caption:  optional, written under the photo
//   voice:    optional, a file inside public/voice, for example '/voice/miss-you.mp3'
//   opensOn:  optional, 'YEAR-MONTH-DAY'. The letter stays locked until that day starts.
export const letters = [
  {
    label: ['Open when', 'you miss me'],
    color: '#f6ead2',
    text: [
      'Noor,',
      'If you opened this one, I am probably missing you too.',
      'Close your eyes and go back to the beach. No towels, no plan, sand in the sandwiches.',
      'I am still there with you.',
      'Now call me. Yes, even if it is late.',
      'Sam',
    ],
    photo: '/photos/2.svg',
    caption: 'our beach day',
    voice: '/voice/placeholder.mp3',
  },
  {
    label: ['Open when', 'we had a fight'],
    color: '#f0c9c0',
    text: [
      'Noor,',
      'I am sorry. I do not know yet what it was about, but I know I would rather be next to you than be right.',
      'Take all the time you need. Then let me buy you that coffee.',
      'Sam',
    ],
    photo: '/photos/1.svg',
    caption: 'same table?',
  },
  {
    label: ['Open when', 'you can’t sleep'],
    color: '#c9d8cc',
    text: [
      'Noor,',
      'Put the phone on your chest and breathe in for four. Hold it. Out for six.',
      'Nothing has to be solved tonight. Tomorrow is a good day to think about it, and I will help.',
      'Sleep well.',
      'Sam',
    ],
    photo: '/photos/6.svg',
    caption: 'me, awake too',
  },
  {
    label: ['Open on', 'your birthday'],
    color: '#cdd6ea',
    opensOn: '2027-01-10',
    text: [
      'Happy birthday, Noor!',
      'You waited. I am impressed, I was sure you would try to peek.',
      'Look under the bed.',
      'Sam',
    ],
    photo: '/photos/7.svg',
    caption: 'cake is at home',
  },
  {
    label: ['Open when', 'you feel proud'],
    color: '#f3dca6',
    text: [
      'Noor,',
      'You did it! I want to hear the whole story, from the start, with all the details you think are boring.',
      'I knew you could do this before you did.',
      'Sam',
    ],
    photo: '/photos/4.svg',
    caption: 'you, basically',
  },
  {
    label: ['Open when I', 'am being annoying'],
    color: '#e3cfe2',
    text: [
      'Noor,',
      'This letter is good for one free “you were right”. Show it to me and I have to say it out loud.',
      'It works once. Choose your moment.',
      'Sam',
    ],
    photo: '/photos/3.svg',
    caption: 'I did bring the umbrella',
  },
];

// Only used by the Instagram reel, see REEL.md
export const reel = {
  hook: 'I turned our messages into a tree',
  full: [1, 2],      // which letters are opened in the long reel
  short: [1],        // and in the 30 second reel
  note: ['Noor,', 'You said it was just texting. Look what it grew into.', 'Yours, Sam'],
};
