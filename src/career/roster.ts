import type { Appearance, SlotId } from '../progress/types';
import type { Accessory } from '../render/accessories';
import type { AiProfile, GymStyleId, StyleStats, SubFamily } from '../sim/types';

/** Anlass eines Spruchs: vor dem Kampf, nach seinem Sieg/seiner Niederlage, Revanche, Respekt, Geringschätzung, unterwegs in der Stadt. */
export type LineKind = 'pre' | 'win' | 'loss' | 'rematch' | 'respect' | 'dismiss' | 'street';

export interface OpponentDef {
  id: string;
  name: string;
  nickname: string;
  origin: string;
  baseStyle: GymStyleId;
  /** Natürliches Gewicht (kg). */
  weight: number;
  /** Platz in der Rangliste am Anfang jeder Karriere (1 = Champion). */
  startPlace: number;
  rival?: boolean;
  appearance: Appearance;
  accessories: Accessory[];
  /** Technik-IDs auf den Tasten-Plätzen, auch aus anderen Stilen. */
  loadout: Partial<Record<SlotId, string>>;
  subs: SubFamily[];
  /** Persönliche Stärken, auf die Werte des Grundstils addiert (vor der Skalierung). */
  statBonus?: Partial<StyleStats>;
  ai: AiProfile;
  lines: Record<LineKind, string[]>;
}

const look = (skin: string, hair: string, top: Appearance['top'], topColor: string, bottom: Appearance['bottom'], bottomColor: string,
  accent: string, extra: Partial<Appearance> = {}): Appearance => ({ skin, hair, top, topColor, bottom, bottomColor, accent, ...extra });

export const ROSTER: OpponentDef[] = [
  {
    id: 'vukov', weight: 84, name: 'Dragan Vukov', nickname: 'Der Eiserne', startPlace: 1, baseStyle: 'wrestling',
    origin: 'Ringer aus Novi Sad, seit vier Jahren ungeschlagen. Redet wenig, schlägt hart, gibt nie nach.',
    appearance: look('#e2b28c', '#111111', 'compression', '#1b1b1b', 'spats', '#1b1b1b', '#b71c1c'),
    accessories: ['bald', 'scar', 'tattooChest'],
    loadout: { j: 'boxing.j', k: 'boxing.k', l: 'boxing.l', downK: 'boxing.downK' },
    subs: ['rnc', 'kimura'],
    statBonus: { power: 18, speed: 22, headMovement: 30, footwork: 15, submissions: 25 },
    ai: { preferredRange: 78, aggression: 0.55, grappleBias: 0.5, groundStrikeBias: 0.75, subBias: 0.3, standUpBias: 0.2 },
    lines: {
      pre: ['Du bist hier, weil du es verdient hast. Ob du bleibst, entscheide ich.', 'Ich habe hundert wie dich gesehen.', 'Atme tief. Es wird lang.'],
      win: ['Steh auf. Lern. Komm wieder.', 'Eisen biegt sich nicht.'],
      loss: ['… Gut. Endlich einer.', 'Der Gürtel gehört dir. Halt ihn fest – ich komme.'],
      rematch: ['Diesmal weiß ich, wer du bist.', 'Du hast mir etwas genommen. Ich hole es zurück.'],
      respect: ['Ich habe deine Kämpfe gesehen. Respekt.', 'Du hast dir diesen Abend verdient.'],
      dismiss: ['Wer hat dich hier reingelassen?', 'Komm wieder, wenn dich jemand kennt.'],
      street: ['Ich laufe jede Nacht diese Runde. Du auch?', 'Der Hafen ist ruhig um diese Zeit. Ich mag das.', 'Schlaf genug. Wer müde kämpft, verliert.'],
    },
  },
  {
    id: 'moraes', weight: 66, name: 'Isabela Moraes', nickname: 'A Sombra', startPlace: 2, baseStyle: 'bjj',
    origin: 'Aus Rio, Schwarzgurt mit 22. Ihre Gegner merken die Submission erst, wenn sie abklopfen.',
    appearance: look('#b07a4f', '#2b1d12', 'rashguard', '#311b92', 'spats', '#212121', '#ffd600', { body: 'f' }),
    accessories: ['ponytail', 'tattooArm'],
    loadout: { l: 'karate.l', downL: 'karate.downL', pullGuard: 'bjj.pullGuard' },
    subs: ['armbar', 'triangle', 'kimura', 'rnc'],
    statBonus: { speed: 20, footwork: 18, power: 15, takedown: 20 },
    ai: { preferredRange: 95, aggression: 0.35, grappleBias: 0.5, groundStrikeBias: 0.2, subBias: 0.75, standUpBias: 0.02 },
    lines: {
      pre: ['Du wirst mich nicht kommen sehen.', 'Am Boden gehörst du mir.'],
      win: ['Ich hab dir gesagt, du siehst mich nicht.', 'Schatten kann man nicht festhalten.'],
      loss: ['Du hast die Lücke gefunden. Selten.', 'Obrigada pela aula. Nächstes Mal ich.'],
      rematch: ['Ich habe jede Sekunde von damals studiert.', 'Revanche. Diesmal im Dunkeln.'],
      respect: ['Du kämpfst klug. Das gefällt mir.', 'Endlich jemand, der nachdenkt.'],
      dismiss: ['Keine Zeit für Weißgurte.', 'Trainier erst mal auf der Matte.'],
      street: ['Ich hab dich vom Kai aus gesehen. Du läufst wie ein Weißgurt.', 'Die Stadt schläft. Ich trainiere.'],
    },
  },
  {
    id: 'arata', weight: 72, name: 'Kenji Arata', nickname: 'Stille', startPlace: 3, baseStyle: 'karate',
    origin: 'Ehemaliger Kumite-Meister aus Osaka. Steht still, wartet – und trifft genau einmal.',
    appearance: look('#e8b996', '#111111', 'compression', '#fafafa', 'longPants', '#fafafa', '#c62828'),
    accessories: ['headband'],
    loadout: { clinchTakedown: 'judo.clinchTakedown' },
    subs: [],
    statBonus: { headMovement: 22, speed: 8, power: 15, tdDefense: 25, clinch: 30 },
    ai: { preferredRange: 128, aggression: 0.2, grappleBias: 0.05, groundStrikeBias: 0.6, subBias: 0.05, standUpBias: 0.95 },
    lines: {
      pre: ['…', 'Ein Schlag genügt.'],
      win: ['Geduld schlägt Kraft.', 'Du hast zu viel gewollt.'],
      loss: ['Mein Fehler. Nicht deiner.', 'Ich verneige mich.'],
      rematch: ['Ich habe meditiert. Über dich.', 'Diesmal warte ich länger.'],
      respect: ['Dein Weg ist ehrlich.', 'Ich kämpfe gern gegen dich.'],
      dismiss: ['Du bist laut. Ich höre dich nicht.', 'Komm wieder, wenn du still sein kannst.'],
      street: ['…', 'Der Brunnen ist still. Lern von ihm.', 'Wer rennt, verschwendet Atem.'],
    },
  },
  {
    id: 'kiatphon', weight: 68, name: 'Saeng Kiatphon', nickname: 'Ellbogen', startPlace: 4, baseStyle: 'muaythai',
    origin: 'Über 200 Kämpfe in Bangkoks Stadien. Wer in seinen Clinch gerät, kommt mit Cuts wieder raus.',
    appearance: look('#c68e63', '#111111', 'singlet', '#0d47a1', 'shorts', '#0d47a1', '#ffffff'),
    accessories: ['tattooArm', 'tattooChest'],
    loadout: {},
    subs: [],
    statBonus: { power: 12, cardio: 10, speed: 18, headMovement: 25, footwork: 15 },
    ai: { preferredRange: 68, aggression: 0.72, grappleBias: 0.3, groundStrikeBias: 0.6, subBias: 0.02, standUpBias: 0.92 },
    lines: {
      pre: ['Komm näher. Ich warte im Clinch.', 'Mein Ellbogen kennt deinen Namen.'],
      win: ['Zu nah, zu spät.', 'Das Lumpinee hat Schlimmeres gesehen.'],
      loss: ['Starke Hände. Kein Grund zu feiern.', 'Ich komme zurück, stärker.'],
      rematch: ['Neue Runde, alter Ellbogen.', 'Ich habe deinen Clinch geübt. Jeden Tag.'],
      respect: ['Du kämpfst wie ein Nak Muay.', 'Guter Kämpfer. Ich verbeuge mich.'],
      dismiss: ['Kinder schlage ich nicht.', 'Erst hundert Kämpfe, dann reden wir.'],
      street: ['Probier die Suppe da drüben. Danach trainierst du besser.', 'Zehn Runden am Sandsack, dann essen. Jeden Tag.'],
    },
  },
  {
    id: 'doyle', weight: 86, name: 'Marcus Doyle', nickname: 'Hammer', startPlace: 5, baseStyle: 'boxing',
    origin: 'Hafenarbeiter aus Cork. Boxt seit er laufen kann, und lässt sich nicht zu Boden bringen.',
    appearance: look('#f3d2b8', '#a33b1f', 'tee', '#1b5e20', 'shorts', '#212121', '#ffd600'),
    accessories: ['beard', 'tattooArm'],
    loadout: {},
    subs: [],
    statBonus: { tdDefense: 28, power: 10, clinch: 15 },
    ai: { preferredRange: 74, aggression: 0.9, grappleBias: 0.02, groundStrikeBias: 0.85, subBias: 0, standUpBias: 0.97 },
    lines: {
      pre: ['Ich komm nach vorn. Immer. Gewöhn dich dran.', 'Hoffentlich hast du ein Kinn.', 'Wir tanzen nicht. Wir prügeln uns.'],
      win: ['Hab ich doch gesagt: Hammer.', 'Gute Nacht, Sportsfreund.'],
      loss: ['Verdammt. Gut gemacht.', 'Nächstes Mal schlag ich zuerst.'],
      rematch: ['Ich hab nicht vergessen, wie sich das angefühlt hat.', 'Zweite Runde, Kumpel. Diesmal richtig.'],
      respect: ['Du hast Mumm. Das mag ich.', 'Einer, der zurückschlägt. Endlich.'],
      dismiss: ['Wer bist du nochmal?', 'Einmal treffe ich, dann ist Feierabend.'],
      street: ['Na, Kleiner? Noch unterwegs um die Zeit?', 'Ich hab Kalle früher die Pratzen gehalten. Lange her.', 'Geh nach Hause. Morgen wird hart.'],
    },
  },
  {
    id: 'demir', weight: 70, name: 'Leyla Demir', nickname: 'Die Wand', startPlace: 6, baseStyle: 'wrestling',
    origin: 'Ringerin aus Bursa, dreimalige Landesmeisterin. Sie will dich am Boden – egal, was es kostet.',
    appearance: look('#d9a07a', '#2b1d12', 'singlet', '#b71c1c', 'singlet', '#b71c1c', '#ffffff', { body: 'f' }),
    accessories: ['ponytail'],
    loadout: {},
    subs: ['kimura'],
    statBonus: { cardio: 6, groundOffense: 12, power: 8, headMovement: 12 },
    ai: { preferredRange: 86, aggression: 0.62, grappleBias: 0.88, groundStrikeBias: 0.92, subBias: 0.12, standUpBias: 0.02 },
    lines: {
      pre: ['Du landest auf dem Rücken. Die Frage ist nur, wann.', 'Ich hoffe, du magst die Matte.'],
      win: ['Wand eins, du null.', 'Unten ist es ungemütlich, oder?'],
      loss: ['Du hast mich oben gehalten. Respekt.', 'Das passiert nicht noch mal.'],
      rematch: ['Ich habe meine Takedowns geschärft. Für dich.', 'Diesmal komme ich tiefer.'],
      respect: ['Du kannst kämpfen. Das wird ein guter Abend.', 'Ich freue mich auf diesen Kampf.'],
      dismiss: ['Leichtes Training heute.', 'Ich brauche nur einen Takedown.'],
      street: ['Ich hab heute schon zweihundert Takedowns gemacht. Und du?', 'Geh mir nicht im Weg rum.'],
    },
  },
  {
    id: 'lindqvist', weight: 90, name: 'Viktor Lindqvist', nickname: 'Wikinger', startPlace: 7, baseStyle: 'kickboxing',
    origin: 'Kickboxer aus Göteborg, zwei Meter Reichweite. Seine hohen Tritte kommen aus dem Nichts.',
    appearance: look('#f3d2b8', '#d8b56a', 'rashguard', '#263238', 'shorts', '#eceff1', '#29b6f6'),
    accessories: ['beard', 'ponytail'],
    loadout: { clinchTakedown: 'judo.clinchTakedown' },
    subs: [],
    statBonus: { power: 10, clinch: 15, throws: 30 },
    ai: { preferredRange: 116, aggression: 0.55, grappleBias: 0.1, groundStrikeBias: 0.6, subBias: 0.02, standUpBias: 0.9 },
    lines: {
      pre: ['Bleib auf Abstand. Das ist mein Abstand.', 'Schau nach oben. Da kommt der Fuß.'],
      win: ['Skål! Der Abend gehört mir.', 'Zu kurz, zu langsam.'],
      loss: ['Gut gekämpft. Das Bier geht auf mich.', 'Ich werde nicht wieder unterschätzen.'],
      rematch: ['Odin hat mir eine zweite Chance gegeben.', 'Diesmal bleibt der Kopf, wo er soll.'],
      respect: ['Ein würdiger Gegner.', 'Mit dir lohnt sich der Kampf.'],
      dismiss: ['Ich trete höher, als du springst.', 'Hol mich, wenn du gewachsen bist.'],
      street: ['Im Norden ist es kälter. Hier lässt sich gut laufen.', 'Ich trete Laternen um, wenn mir langweilig ist. Nur Spaß.'],
    },
  },
  {
    id: 'okafor', weight: 69, name: 'Amara Okafor', nickname: 'Klapperschlange', startPlace: 8, baseStyle: 'judo',
    origin: 'Judoka aus Lagos, Olympia-Kader. Wirft dich und hängt schon am Arm, bevor du liegst.',
    appearance: look('#6a4026', '#111111', 'compression', '#004d40', 'spats', '#004d40', '#ff6f00', { body: 'f' }),
    accessories: ['headband', 'tattooArm'],
    loadout: {},
    subs: ['armbar', 'kimura'],
    statBonus: { submissions: 15, speed: 5, power: 8 },
    ai: { preferredRange: 72, aggression: 0.45, grappleBias: 0.75, groundStrikeBias: 0.3, subBias: 0.78, standUpBias: 0.3 },
    lines: {
      pre: ['Hörst du das Rasseln? Das bin ich.', 'Ein Wurf, ein Arm, fertig.'],
      win: ['Gift wirkt schnell.', 'Du hast nicht auf das Rasseln gehört.'],
      loss: ['Ausgewichen. Beeindruckend.', 'Ich beiße das nächste Mal tiefer.'],
      rematch: ['Ich häute mich und komme zurück.', 'Diesmal kein Rasseln, nur der Biss.'],
      respect: ['Du bist schwer zu greifen. Gut.', 'Dein Gleichgewicht ist echt.'],
      dismiss: ['Leichte Beute.', 'Ich werfe dich, bevor du grüßt.'],
      street: ['Du gehst zu breitbeinig. Ein Wurf, und du liegst.', 'Ich warte auf jemanden. Nicht auf dich.'],
    },
  },
  {
    id: 'herrera', weight: 74, name: 'Tomás Herrera', nickname: 'El Gato', startPlace: 9, baseStyle: 'boxing',
    origin: 'Konterboxer aus Guadalajara. Lässt dich schlagen, weicht aus und trifft dann zurück.',
    appearance: look('#c68e63', '#2b1d12', 'tee', '#fafafa', 'shorts', '#c62828', '#2e7d32'),
    accessories: ['tattooChest', 'scar'],
    loadout: {},
    subs: [],
    statBonus: { headMovement: 6, footwork: 8, speed: 5 },
    ai: { preferredRange: 106, aggression: 0.28, grappleBias: 0.02, groundStrikeBias: 0.6, subBias: 0, standUpBias: 0.95 },
    lines: {
      pre: ['Schlag ruhig. Ich bin schon weg.', '¿Listo? Ich hoffe, du bist schnell.'],
      win: ['Katzen landen immer auf den Füßen.', 'Du hast nur Luft getroffen.'],
      loss: ['Du hast die Katze erwischt. Selten.', 'Neun Leben, eins weniger.'],
      rematch: ['Die Katze erinnert sich.', 'Revancha. Diesmal kratze ich.'],
      respect: ['Du bist ein echter Kämpfer, hermano.', 'Mit dir wird es ein Tanz.'],
      dismiss: ['Zu langsam für mich.', 'Du triffst mich nicht mal im Spiegel.'],
      street: ['Schöne Nacht, oder? Fast zu schön zum Boxen.', 'Ich hab dich trainieren sehen. Nicht schlecht. Nicht gut.', 'Wer ist schneller zum Kiosk? Nur Spaß, ich gewinne.'],
    },
  },
  {
    id: 'kapanadze', weight: 80, name: 'Nino Kapanadze', nickname: 'Bär', startPlace: 10, baseStyle: 'judo',
    origin: 'Aus Tiflis, schwere Würfe und harte Knie im Clinch. Wer unten liegt, bleibt unten.',
    appearance: look('#e2b28c', '#4a2f18', 'singlet', '#3e2723', 'longPants', '#3e2723', '#ffb300', { body: 'f' }),
    accessories: ['bald', 'beard'],
    loadout: { clinchK: 'muaythai.clinchK', clinchL: 'muaythai.clinchL' },
    subs: ['kimura'],
    statBonus: { power: 14, groundOffense: 10 },
    ai: { preferredRange: 68, aggression: 0.5, grappleBias: 0.7, groundStrikeBias: 0.85, subBias: 0.18, standUpBias: 0.28 },
    lines: {
      pre: ['Der Bär umarmt gern.', 'Komm in meine Arme. Es tut nur kurz weh.'],
      win: ['Winterschlaf für dich.', 'Bären gewinnen im Clinch.'],
      loss: ['Du bist stärker als du aussiehst.', 'Ich gehe zurück in die Berge und trainiere.'],
      rematch: ['Der Bär ist aufgewacht.', 'Diesmal ist die Umarmung fester.'],
      respect: ['Du hast Kraft. Echte Kraft.', 'Gute Familie, gute Schule.'],
      dismiss: ['Du bist ein Hase.', 'Ich esse Hasen zum Frühstück.'],
      street: ['Ich trage meinen Kühlschrank zu Fuß nach Hause. Training.', 'Hast du Hunger? Ich immer.'],
    },
  },
  {
    id: 'brandauer', weight: 77, name: 'Felix Brandauer', nickname: 'Spinne', startPlace: 11, baseStyle: 'bjj',
    origin: 'Aus Graz, lange Beine, endlose Geduld. Er zieht dich in seine Guard und wartet auf die Triangle.',
    appearance: look('#f3d2b8', '#7a4f26', 'rashguard', '#f57f17', 'longPants', '#212121', '#212121'),
    accessories: [],
    loadout: { shoot: 'wrestling.shoot' },
    subs: ['triangle', 'armbar'],
    statBonus: { takedown: 15, groundDefense: 5 },
    ai: { preferredRange: 80, aggression: 0.35, grappleBias: 0.7, groundStrikeBias: 0.15, subBias: 0.82, standUpBias: 0 },
    lines: {
      pre: ['Mein Netz ist gespannt.', 'Je mehr du zappelst, desto enger wird es.'],
      win: ['Gefangen.', 'Acht Beine, ein Ende.'],
      loss: ['Du bist aus dem Netz gekommen. Wie?', 'Ich webe ein neues.'],
      rematch: ['Ich habe ein neues Netz gewebt.', 'Diesmal reißt kein Faden.'],
      respect: ['Du hast Technik. Das schätze ich.', 'Ein guter Puzzle-Gegner.'],
      dismiss: ['Fliege.', 'Du bist schon im Netz, du weißt es nur nicht.'],
      street: ['Psst. Siehst du die Katze? Die bewegt sich wie ich.', 'Ich kenne jede Gasse hier. Du nicht.'],
    },
  },
  {
    id: 'kowalski', weight: 76, name: 'Jace Kowalski', nickname: 'Kralle', startPlace: 12, baseStyle: 'kickboxing', rival: true,
    origin: 'Hat am selben Tag wie du angefangen. Großes Maul, wilde Kombinationen – und er will dich unbedingt schlagen.',
    appearance: look('#e8b996', '#111111', 'compression', '#880e4f', 'shorts', '#111111', '#e91e63'),
    accessories: ['tattooArm', 'tattooChest', 'scar'],
    loadout: { shoot: 'wrestling.shoot' },
    subs: [],
    statBonus: { takedown: 20, cardio: 4 },
    ai: { preferredRange: 92, aggression: 0.82, grappleBias: 0.25, groundStrikeBias: 0.85, subBias: 0.05, standUpBias: 0.7 },
    lines: {
      pre: ['Endlich. Ich hab auf diesen Abend gewartet.', 'Heute sieht jeder, wer von uns besser ist.', 'Dein Name ist in meinem Notizbuch. Ganz oben.'],
      win: ['Hab ich doch gesagt! Ich bin besser!', 'Schreib dir das hinter die Ohren.'],
      loss: ['Das war Glück. Reines Glück.', 'Freu dich nicht zu früh. Ich bin noch da.'],
      rematch: ['Revanche! Diesmal gibt es keine Ausreden.', 'Ich hab für diesen Tag gelebt.'],
      respect: ['Okay. Du bist gut. Aber ich werde besser.', 'Ich hasse es, aber: Respekt.'],
      dismiss: ['Du bist doch nur mein Aufwärmen.', 'Ich lach mich tot. Du gegen mich?'],
      street: ['Na, auch noch wach? Ich trainier doppelt, seit du da bist.', 'Glotz nicht so. Wir sehen uns im Underground.', 'Ich wohn um die Ecke. Lauf mir nicht ständig über den Weg.'],
    },
  },
];

export const RIVAL_ID = 'kowalski';

const BY_ID = new Map(ROSTER.map((o) => [o.id, o]));

export function opponentById(id: string): OpponentDef | undefined {
  return BY_ID.get(id);
}
