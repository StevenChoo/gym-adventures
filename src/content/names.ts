// Random athlete names. Players cannot type a name, so no real names or personal data enter the game or the shared world.
// Names already used by NPCs are left out.
import type { Sex } from '../sim/types';

export const NAMES: Record<Sex, string[]> = {
  male: [
    'Kevin', 'Bram', 'Daan', 'Luca', 'Mohammed', 'Jayden', 'Sem', 'Noah', 'Mateo', 'Kenji', 'Arjun', 'Tobias', 'Rico', 'Finn', 'Omar', 'Diego',
    'Sven', 'Jesse', 'Thijs', 'Milan', 'Yusuf', 'Lars', 'Marco', 'Kwame', 'Raf', 'Joep', 'Stijn', 'Hugo', 'Emre', 'Tariq',
  ],
  female: [
    'Fleur', 'Noor', 'Emma', 'Yara', 'Lotte', 'Mila', 'Priya', 'Sofia', 'Aisha', 'Femke', 'Zoë', 'Lina', 'Isa', 'Chloé', 'Mei', 'Jade', 'Saar',
    'Roos', 'Esmee', 'Nadia', 'Ilse', 'Amara', 'Lieke', 'Maud', 'Selin', 'Tess', 'Nina', 'Ayla', 'Kiki', 'Merel',
  ],
};
