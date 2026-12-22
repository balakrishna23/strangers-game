// The four chapters, in order: what each is called, when it happens, and its sections.

import { Chapter1, SECTIONS as CH1 } from './ch1.js';
import { Chapter2, SECTIONS as CH2 } from './ch2.js';
import { Chapter3, SECTIONS as CH3 } from './ch3.js';
import { Chapter4, SECTIONS as CH4 } from './ch4.js';

export const CHAPTERS = {
  1: { make: Chapter1, title: 'The paper', when: 'Years before', sections: CH1 },
  2: { make: Chapter2, title: 'The spoon', when: 'Years later', sections: CH2 },
  3: { make: Chapter3, title: 'The tube', when: 'The next day', sections: CH3 },
  4: { make: Chapter4, title: 'The clear moment', when: 'That night', sections: CH4 },
};
export const LAST_CHAPTER = 4;
