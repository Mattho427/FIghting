import { sleep } from '../src/career/week';
import { decayMuscle, trainFitness } from '../src/fitness/train';
import { createProfile, defaultAppearance } from '../src/progress/profile';

const fresh = () => createProfile('Kim', 'boxing', defaultAppearance('boxing'), 'k1');

describe('fitness-ertrag', () => {
  test('krafttraining: kraft steigt zur 85 hin, muskeln +6, 25 energie', () => {
    const p = fresh();
    p.stats.power = 40;
    p.career.day = 3;
    const g = trainFitness(p, 'lift', 1);
    expect(p.stats.power).toBe(44.5);
    expect(g).toMatchObject({ power: 4.5, muscle: 6, cardio: 0, factor: 1 });
    expect(p.fitness.muscle).toBe(6);
    expect(p.career.energy).toBe(75);
    expect(p.fitness.lastLiftDay).toBe(3);
  });

  test('kardio: kondition steigt, muskeln bleiben', () => {
    const p = fresh();
    p.stats.cardio = 45;
    const g = trainFitness(p, 'run', 0.5);
    expect(p.stats.cardio).toBe(47);
    expect(g).toMatchObject({ cardio: 2, power: 0, muscle: 0 });
    expect(p.fitness.muscle).toBe(0);
  });

  test('kraft über 85 bleibt, muskeln steigen trotzdem', () => {
    const p = fresh();
    p.stats.power = 90;
    trainFitness(p, 'lift', 1);
    expect(p.stats.power).toBe(90);
    expect(p.fitness.muscle).toBeGreaterThan(0);
  });

  test('müde: unter 30 energie halber ertrag, bei 0 ein viertel, energie bleibt bei 0', () => {
    const p = fresh();
    p.career.energy = 20;
    expect(trainFitness(p, 'lift', 1)).toMatchObject({ factor: 0.5, muscle: 3 });
    expect(p.career.energy).toBe(0);
    expect(trainFitness(p, 'lift', 1)).toMatchObject({ factor: 0.25, muscle: 1.5 });
    expect(p.career.energy).toBe(0);
  });

  test('muskeln höchstens 100', () => {
    const p = fresh();
    p.fitness.muscle = 98;
    trainFitness(p, 'lift', 1);
    expect(p.fitness.muscle).toBe(100);
  });

  test('muskelabbau erst ab 7 tagen ohne krafttraining, 2 pro tag, nie unter 0', () => {
    const p = fresh();
    trainFitness(p, 'lift', 1);
    expect(p.fitness.muscle).toBe(6);
    for (let d = 0; d < 6; d++) sleep(p);
    expect(p.fitness.muscle).toBe(6);
    sleep(p);
    expect(p.fitness.muscle).toBe(4);
    sleep(p);
    expect(p.fitness.muscle).toBe(2);
    sleep(p);
    sleep(p);
    expect(p.fitness.muscle).toBe(0);
    expect(decayMuscle(p)).toBe(0);
  });

  test('morgenmeldung nennt den muskelabbau, aber nur wenn wirklich etwas schwindet', () => {
    const p = fresh();
    trainFitness(p, 'lift', 1);
    for (let d = 0; d < 6; d++) {
      sleep(p);
      expect(p.career.news.some((n) => n.includes('Muskeln'))).toBe(false);
    }
    sleep(p);
    expect(p.career.news.some((n) => n.includes('Muskeln') && n.includes('Krafttraining'))).toBe(true);
    const q = fresh();
    for (let d = 0; d < 9; d++) sleep(q);
    expect(q.career.news.some((n) => n.includes('Muskeln'))).toBe(false);
  });

  test('training zählt für revanche-sperren wie gym-training', () => {
    const p = fresh();
    p.career.blocks = { kralle: { untilDay: 10, units: 0 } };
    trainFitness(p, 'run', 1);
    expect(p.career.blocks.kralle.units).toBe(1);
  });
});
