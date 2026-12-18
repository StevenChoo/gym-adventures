// The coach's weekly interventions: what they are called, which temptations a veto covers, and how they read in the story.
import type { Temptation } from '../sim/types';

export const TEMPTATION_META: Record<Temptation, { label: string; options: string[] }> = {
  'junk-food': { label: 'Junk food', options: ['takeaway.order', 'mealprep-chicken.abandon'] },
  'late-nights': { label: 'Late nights', options: ['drinks.closing'] },
  'shady-supplements': { label: "Dennis's products", options: ['dennis-intro.buy', 'dennis-again.buy', 'dennis-recall.finish'] },
  'max-outs': { label: 'Max-outs and pushing through', options: ['pr-attempt.send', 'overtraining.ignore', 'injured-training.push'] },
};

export const INTERVENTION_META = {
  pep: { label: 'Pep talk', hint: 'Mood up for the week.' },
  veto: { label: 'Veto', hint: 'One temptation is refused this week.' },
  rest: { label: 'Rest order', hint: 'No training after Thursday.' },
} as const;

/** Story text for interventions, with the same placeholders as pack text. */
export const COACH_TEXT = {
  pep: {
    title: 'Pep Talk',
    text: 'On Monday the coach gave {n} a pep talk. {He} nodded through all of it and walked into the gym like the trailer of a sports film.',
    caption: 'Monday pep talk. {He} left like a film trailer.',
  },
  rest: {
    title: "Coach's Orders",
    text: 'Coach\'s orders: no training after Thursday. {n} rested under protest and lifted the TV remote with perfect form.',
  },
  veto: 'Coach veto',
};
