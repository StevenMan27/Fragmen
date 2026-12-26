// Tipe bersama Museum Gelap: 18 ruang pameran pola desain manipulatif.

export type ExampleKind = 'button' | 'modal' | 'countdown' | 'newsletter' | 'cookie';

export interface Quiz {
  question: string;
  options: readonly [string, string, string];
  answer: number;
  why: string;
}

export interface Exhibit {
  id: string;
  name: string;
  example: ExampleKind;
  description: string;
  exampleLabel: string;
  lesson: string;
  quiz: Quiz;
}

export type DemoNote = (message: string) => void;

export interface DemoProps {
  onNote: DemoNote;
}

export type MuseumView = 'gallery' | 'room' | 'done';

export interface MuseumSave {
  view: MuseumView;
  index: number;
  visited: string[];
  quizAnswer: Record<string, boolean>;
  picks: Record<string, number>;
}
