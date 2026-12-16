import { TRAINER_LOOKS } from '../render/trainers';
import { STYLE_ORDER } from '../sim/styles';
import type { GymStyleId } from '../sim/types';
import type { GymDef } from './types';

/** Die sieben Gyms der Stadt. Alle Namen sind erfunden. */
export const GYMS: Record<GymStyleId, GymDef> = {
  boxing: {
    id: 'boxing',
    name: 'Kalles Boxkeller',
    sign: { text: 'KALLES BOXKELLER', color: '#ffb300' },
    drills: ['pads', 'evade'],
    trainer: {
      name: 'Onkel Kalle',
      look: TRAINER_LOOKS.boxing,
      lines: {
        greet: ['Na, auch mal wieder da?', 'Rein in den Keller. Wir haben zu tun.', 'Fäuste hoch. Handschuhe gibt’s hier nicht.'],
        praise: ['Hm. Das war gar nicht schlecht.', 'So. Genau so. Merk dir das.', 'Da steckt ein Boxer drin. Irgendwo.'],
        scold: ['Hände hoch, verdammt!', 'Das war nix. Nochmal.', 'Kinn runter!', 'Meine Oma schlägt schneller.'],
        rankUp: ['Ich sag’s nur einmal: Das war richtig gut.', 'Nächste Stufe. Bild dir nix drauf ein.', 'Hätt ich nicht gedacht. Weiter so.'],
        locked: ['Das zeig ich dir, wenn du so weit bist.', 'Erst mal die Grundschläge, dann reden wir.'],
        quick: ['Seilspringen und Schattenboxen. Ab.', 'Drei Runden am Sack. Und nicht schlampen.'],
      },
    },
  },
  kickboxing: {
    id: 'kickboxing',
    name: 'Fight Factory',
    sign: { text: 'FIGHT FACTORY', color: '#ff4081' },
    drills: ['kickPads', 'counter'],
    trainer: {
      name: 'Mira',
      look: TRAINER_LOOKS.kickboxing,
      lines: {
        greet: ['Los, los, los! Aufwärmen ist vorbei!', 'Willkommen in der Factory! Heute wird geschwitzt!', 'Da bist du ja! Zeig mir, was du hast!'],
        praise: ['JA! Genau so!', 'Das knallt! Weiter!', 'Sauber! So will ich das sehen!'],
        scold: ['Schneller! Das war lahm!', 'Kombi zu Ende schlagen!', 'Nicht nachdenken, schlagen!'],
        rankUp: ['Stark! Du bist eine Stufe weiter!', 'Ich hab’s gewusst! Aufstieg!', 'Das war fast Meister-Niveau. Neue Stufe!'],
        locked: ['Noch nicht! Erst die Basics!', 'Kommt noch – erst musst du dir das verdienen!'],
        quick: ['Schnelle Runde am Sack – los!', 'Zwei Minuten Schattenboxen vor dem Spiegel, Tempo!'],
      },
    },
  },
  muaythai: {
    id: 'muaythai',
    name: 'Tiger-Camp',
    sign: { text: 'TIGER-CAMP', color: '#ff7043' },
    drills: ['thaiPads', 'clinchKnees'],
    trainer: {
      name: 'Kru Somchai',
      look: TRAINER_LOOKS.muaythai,
      lines: {
        greet: ['Sawasdee. Wir beginnen.', 'Ruhig atmen. Dann treten.', 'Hüfte zuerst. Immer Hüfte.'],
        praise: ['Dee mak. Sehr gut.', 'Ja. Das ist ein Kick.', 'Die Hüfte dreht. Gut.'],
        scold: ['Nein. Hüfte!', 'Zu viel gedacht, zu spät getreten.', 'Noch einmal. Ruhig.'],
        rankUp: ['Du lernst. Neue Stufe.', 'Der Weg ist lang. Du bist ein Stück weiter.', 'Gut. Jetzt beginnt die echte Arbeit.'],
        locked: ['Noch nicht. Geduld.', 'Erst das Fundament.'],
        quick: ['Seilspringen. Tausend Mal.', 'Reifen-Training. Bis die Beine brennen.'],
      },
    },
  },
  wrestling: {
    id: 'wrestling',
    name: 'Ringerhalle Nord',
    sign: { text: 'RINGERHALLE NORD', color: '#90caf9' },
    drills: ['shootTiming', 'sprawl'],
    trainer: {
      name: 'Coach Brandt',
      look: TRAINER_LOOKS.wrestling,
      lines: {
        greet: ['*Pfiff!* Antreten! Die Matte ist warm!', 'Wer zu spät kommt, macht Liegestütze!', 'Da ist ja mein Lieblingsgesicht. Los geht’s!'],
        praise: ['Sauber! So wird gerungen!', 'Ja! Das will ich sehen!', 'Stark! Ich bin stolz auf dich!'],
        scold: ['Tiefer! Viel tiefer!', 'Das war zu spät! Nochmal!', 'Kopf hoch, Hüfte runter!'],
        rankUp: ['*Pfiff!* Aufstieg! Gut gemacht!', 'Hab ich doch immer gesagt: Da steckt was drin!', 'Neue Stufe! Und morgen trotzdem pünktlich!'],
        locked: ['Erst die Grundlagen, dann die Kür!', 'Das gibt’s, wenn du so weit bist. Nicht vorher.'],
        quick: ['Zehn Runden Sprossenwand und Seil! Abmarsch!', 'Brücken und Liegestütze, bis ich pfeife!'],
      },
    },
  },
  judo: {
    id: 'judo',
    name: 'Dojo Mori',
    sign: { text: 'DOJO MORI', color: '#e8e0d0' },
    drills: ['throws', 'osaekomi'],
    trainer: {
      name: 'Sensei Mori',
      look: TRAINER_LOOKS.judo,
      lines: {
        greet: ['*verbeugt sich*', 'Hajime.', 'Gut, dass du da bist.'],
        praise: ['Ippon.', 'Gut.', 'Hm. Ja.'],
        scold: ['Nein.', 'Gleichgewicht.', 'Noch einmal.'],
        rankUp: ['*verbeugt sich tief* Neuer Gürtel.', 'Trag ihn mit Demut.', 'Gut. Weiter.'],
        locked: ['Noch nicht.', 'Später.'],
        quick: ['Ukemi. Hundert Mal.', 'Uchikomi an der Wand. Bis es von selbst geht.'],
      },
    },
  },
  bjj: {
    id: 'bjj',
    name: 'No-Gi Lab',
    sign: { text: 'NO-GI LAB', color: '#66bb6a' },
    drills: ['positions', 'subChain'],
    trainer: {
      name: 'Rafa',
      look: TRAINER_LOOKS.bjj,
      lines: {
        greet: ['Ey, willkommen im Lab! Heute flowen wir.', 'Schön, dich zu sehen! Bock auf Positionen?', 'Easy, erst mal ankommen. Dann rollen wir.'],
        praise: ['Uuuh, wie sauber war das denn!', 'Genau das! Hebel statt Kraft!', 'Perfekt! Das ist Jiu-Jitsu!'],
        scold: ['Kein Stress. Das Timing war zu früh.', 'Fast! Atmen, dann nochmal.', 'Lies den Partner, nicht die Uhr.'],
        rankUp: ['Komm her! Neuer Gurt, voll verdient!', 'Was für eine Entwicklung! Neuer Gurt!', 'Ich feier dich! Nächster Gurt!'],
        locked: ['Das kommt noch, versprochen.', 'Eins nach dem anderen. Erst die Basics.'],
        quick: ['Okay, ein paar Drills an der Wand, ganz entspannt.', 'Hip Escapes, eine Bahn hin und zurück.'],
      },
    },
  },
  karate: {
    id: 'karate',
    name: 'Dojo Kiai',
    sign: { text: 'DOJO KIAI', color: '#ef5350' },
    drills: ['inout', 'counterKick'],
    trainer: {
      name: 'Sensei Ito',
      look: TRAINER_LOOKS.karate,
      lines: {
        greet: ['Rei. Wir beginnen pünktlich.', 'Stand korrigieren. Ferse zwei Zentimeter weiter.', 'Heute achten wir auf Kime.'],
        praise: ['Korrekt.', 'Gut. Präzise.', 'Akzeptabel. Sehr akzeptabel.'],
        scold: ['Zu spät. Eine Zehntelsekunde.', 'Die Hand kommt zurück zur Hüfte!', 'Nicht so. Noch einmal, sauber.'],
        rankUp: ['Die Technik ist sauber genug für den nächsten Gürtel.', 'Neuer Gürtel. Das Korrigieren hört trotzdem nicht auf.', 'Gut. Der nächste Gürtel.'],
        locked: ['Erst die Grundtechnik.', 'Dafür ist es zu früh.'],
        quick: ['Kata. Zehn Wiederholungen, korrekt.', 'Makiwara. Hundert Mal, jede Faust gleich.'],
      },
    },
  },
};

export const GYM_ORDER: GymStyleId[] = [...STYLE_ORDER];
