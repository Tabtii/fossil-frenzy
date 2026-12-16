import { Image } from 'react-native';

const marks = {
  defend: require('../../../assets/field/defend.png'),
  buff: require('../../../assets/field/buff.png'),
  debuff: require('../../../assets/field/debuff.png'),
  heal: require('../../../assets/field/heal.png'),
  unknown: require('../../../assets/field/unknown.png'),
  fight: require('../../../assets/field/fight.png'),
  elite: require('../../../assets/field/elite.png'),
  rest: require('../../../assets/field/rest.png'),
  dig: require('../../../assets/field/dig.png'),
  boss: require('../../../assets/field/boss.png'),
  deck: require('../../../assets/field/deck.png'),
  home: require('../../../assets/field/home.png'),
  book: require('../../../assets/field/book.png'),
  compass: require('../../../assets/field/compass.png'),
  sun: require('../../../assets/field/sun.png'),
  code: require('../../../assets/field/code.png'),
  gear: require('../../../assets/field/gear.png'),
  draw: require('../../../assets/field/draw.png'),
  discard: require('../../../assets/field/discard.png'),
};

export function FieldMark({ name, size = 24, ink }: { name: keyof typeof marks; size?: number; ink?: string }) {
  return <Image accessible={false} source={marks[name]} style={{ width: size, height: size, tintColor: ink }} />;
}
