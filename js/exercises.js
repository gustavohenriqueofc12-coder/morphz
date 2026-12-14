// Biblioteca de exercícios: Free Exercise DB (domínio público / Unlicense)
// https://github.com/yuhonas/free-exercise-db — 887 exercícios com fotos.
// Os dados ficam em web/data/exercises.json (cópia local); as fotos vêm do GitHub.

export const IMG_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';

export const MUSCLES = {
  peito: 'Peito', costas: 'Costas', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps',
  antebracos: 'Antebraços', quadriceps: 'Quadríceps', posteriores: 'Posteriores de coxa',
  gluteos: 'Glúteos', panturrilhas: 'Panturrilhas', abdomen: 'Abdômen', core: 'Core',
};

const MUSCLE_MAP = {
  chest: 'peito', lats: 'costas', 'middle back': 'costas', traps: 'costas', 'lower back': 'core',
  shoulders: 'ombros', neck: 'ombros', biceps: 'biceps', triceps: 'triceps', forearms: 'antebracos',
  quadriceps: 'quadriceps', hamstrings: 'posteriores', glutes: 'gluteos', adductors: 'gluteos',
  abductors: 'gluteos', calves: 'panturrilhas', abdominals: 'abdomen',
};

const MUSCLE_PT = {
  chest: 'peitoral', lats: 'dorsais', 'middle back': 'meio das costas', traps: 'trapézio',
  'lower back': 'lombar', shoulders: 'ombros', neck: 'pescoço', biceps: 'bíceps', triceps: 'tríceps',
  forearms: 'antebraços', quadriceps: 'quadríceps', hamstrings: 'posteriores', glutes: 'glúteos',
  adductors: 'adutores', abductors: 'abdutores', calves: 'panturrilhas', abdominals: 'abdômen',
};

export const EQUIPMENT = {
  halteres: 'Halteres', barra: 'Barras', maquina: 'Máquinas', polia: 'Polias',
  corporal: 'Peso corporal', elastico: 'Elásticos', kettlebell: 'Kettlebell', outros: 'Outros',
};
const EQUIP_MAP = {
  dumbbell: 'halteres', barbell: 'barra', 'e-z curl bar': 'barra', machine: 'maquina', cable: 'polia',
  'body only': 'corporal', bands: 'elastico', kettlebells: 'kettlebell',
};

export const LEVELS = { beginner: 'Iniciante', intermediate: 'Intermediário', expert: 'Avançado' };
export const CATEGORIES = {
  strength: 'Força', powerlifting: 'Powerlifting', 'olympic weightlifting': 'Levantamento olímpico',
  stretching: 'Alongamento', plyometrics: 'Pliometria', cardio: 'Cardio', strongman: 'Strongman',
};
export const FORCE = { push: 'Empurrar', pull: 'Puxar', static: 'Isométrico' };
export const MECHANIC = { compound: 'Multiarticular', isolation: 'Isolado' };

// Nomes em português dos exercícios mais comuns (o restante aparece em inglês e é pesquisável nos dois idiomas).
const PT = {
  'Barbell_Bench_Press_-_Medium_Grip': ['Supino reto com barra', 'supino reto'],
  Dumbbell_Bench_Press: ['Supino reto com halteres'],
  'Barbell_Incline_Bench_Press_-_Medium_Grip': ['Supino inclinado com barra', 'supino inclinado'],
  Incline_Dumbbell_Press: ['Supino inclinado com halteres'],
  Decline_Barbell_Bench_Press: ['Supino declinado com barra'],
  Decline_Dumbbell_Bench_Press: ['Supino declinado com halteres'],
  'Close-Grip_Barbell_Bench_Press': ['Supino fechado', 'supino pegada fechada'],
  Machine_Bench_Press: ['Supino na máquina'],
  Smith_Machine_Bench_Press: ['Supino no Smith'],
  Smith_Machine_Incline_Bench_Press: ['Supino inclinado no Smith'],
  Dumbbell_Flyes: ['Crucifixo reto com halteres', 'crucifixo'],
  Incline_Dumbbell_Flyes: ['Crucifixo inclinado com halteres'],
  Butterfly: ['Voador (peck deck)', 'peck deck', 'fly máquina'],
  Flat_Bench_Cable_Flyes: ['Crucifixo na polia'],
  Incline_Cable_Flye: ['Crucifixo inclinado na polia'],
  Cable_Crossover: ['Crossover', 'cross over'],
  Pushups: ['Flexão de braços', 'flexão'],
  'Push-Up_Wide': ['Flexão aberta'],
  'Dips_-_Chest_Version': ['Paralelas (peito)', 'mergulho'],
  'Dips_-_Triceps_Version': ['Paralelas (tríceps)', 'mergulho'],
  Bench_Dips: ['Mergulho no banco', 'tríceps banco'],
  Pullups: ['Barra fixa', 'pull-up'],
  'Chin-Up': ['Barra fixa supinada', 'chin-up'],
  'Wide-Grip_Lat_Pulldown': ['Puxada frontal aberta', 'pulldown', 'puxada alta'],
  'Close-Grip_Front_Lat_Pulldown': ['Puxada frontal fechada'],
  'V-Bar_Pulldown': ['Puxada com triângulo'],
  Bent_Over_Barbell_Row: ['Remada curvada com barra', 'remada curvada'],
  'Reverse_Grip_Bent-Over_Rows': ['Remada curvada supinada'],
  'One-Arm_Dumbbell_Row': ['Remada unilateral com halter', 'serrote'],
  Seated_Cable_Rows: ['Remada baixa na polia', 'remada sentada'],
  'T-Bar_Row_with_Handle': ['Remada cavalinho', 'remada T'],
  'Lying_T-Bar_Row': ['Remada cavalinho apoiada'],
  Inverted_Row: ['Remada invertida'],
  Barbell_Deadlift: ['Levantamento terra', 'terra'],
  Sumo_Deadlift: ['Levantamento terra sumô', 'terra sumô'],
  Romanian_Deadlift: ['Stiff / terra romeno', 'terra romeno', 'RDL'],
  'Stiff-Legged_Barbell_Deadlift': ['Stiff com barra', 'stiff'],
  'Stiff-Legged_Dumbbell_Deadlift': ['Stiff com halteres', 'stiff'],
  Trap_Bar_Deadlift: ['Terra com trap bar'],
  Hyperextensions_Back_Extensions: ['Hiperextensão lombar', 'extensão lombar'],
  Good_Morning: ['Bom dia (good morning)'],
  Barbell_Shrug: ['Encolhimento com barra', 'encolhimento'],
  Dumbbell_Shrug: ['Encolhimento com halteres', 'encolhimento'],
  Face_Pull: ['Face pull'],
  Barbell_Shoulder_Press: ['Desenvolvimento com barra', 'desenvolvimento'],
  Standing_Military_Press: ['Desenvolvimento militar em pé', 'militar'],
  Seated_Barbell_Military_Press: ['Desenvolvimento militar sentado'],
  Dumbbell_Shoulder_Press: ['Desenvolvimento com halteres'],
  Arnold_Dumbbell_Press: ['Desenvolvimento Arnold', 'arnold press'],
  Machine_Shoulder_Military_Press: ['Desenvolvimento na máquina'],
  Side_Lateral_Raise: ['Elevação lateral com halteres', 'elevação lateral'],
  Cable_Seated_Lateral_Raise: ['Elevação lateral na polia'],
  Front_Dumbbell_Raise: ['Elevação frontal com halteres', 'elevação frontal'],
  Reverse_Flyes: ['Crucifixo invertido', 'voador invertido'],
  Reverse_Machine_Flyes: ['Crucifixo invertido na máquina', 'peck deck invertido'],
  Upright_Barbell_Row: ['Remada alta com barra', 'remada alta'],
  Barbell_Curl: ['Rosca direta com barra', 'rosca direta'],
  'EZ-Bar_Curl': ['Rosca direta barra W', 'rosca W'],
  Dumbbell_Bicep_Curl: ['Rosca com halteres'],
  Dumbbell_Alternate_Bicep_Curl: ['Rosca alternada', 'rosca alternada com halteres'],
  Hammer_Curls: ['Rosca martelo', 'martelo'],
  Preacher_Curl: ['Rosca Scott', 'scott'],
  Machine_Preacher_Curls: ['Rosca Scott na máquina'],
  Concentration_Curls: ['Rosca concentrada'],
  Incline_Dumbbell_Curl: ['Rosca inclinada com halteres'],
  Standing_Biceps_Cable_Curl: ['Rosca na polia'],
  Spider_Curl: ['Rosca spider'],
  Reverse_Barbell_Curl: ['Rosca inversa'],
  Triceps_Pushdown: ['Tríceps pulley', 'tríceps polia'],
  'Triceps_Pushdown_-_Rope_Attachment': ['Tríceps corda', 'tríceps pulley corda'],
  'Triceps_Pushdown_-_V-Bar_Attachment': ['Tríceps pulley barra V'],
  'EZ-Bar_Skullcrusher': ['Tríceps testa', 'testa'],
  Lying_Triceps_Press: ['Tríceps testa com barra'],
  Standing_Dumbbell_Triceps_Extension: ['Tríceps francês com halter', 'francês'],
  Cable_Rope_Overhead_Triceps_Extension: ['Tríceps francês na polia'],
  'Tricep_Dumbbell_Kickback': ['Tríceps coice', 'kickback'],
  Barbell_Full_Squat: ['Agachamento livre', 'agachamento'],
  Barbell_Squat: ['Agachamento com barra', 'agachamento'],
  Front_Barbell_Squat: ['Agachamento frontal'],
  Goblet_Squat: ['Agachamento goblet'],
  Smith_Machine_Squat: ['Agachamento no Smith'],
  Hack_Squat: ['Agachamento hack', 'hack'],
  Leg_Press: ['Leg press 45°', 'leg press'],
  Leg_Extensions: ['Cadeira extensora', 'extensora'],
  Lying_Leg_Curls: ['Mesa flexora', 'flexora deitada'],
  Seated_Leg_Curl: ['Cadeira flexora', 'flexora sentada'],
  Standing_Leg_Curl: ['Flexora em pé'],
  Dumbbell_Lunges: ['Afundo com halteres', 'passada', 'avanço'],
  Barbell_Lunge: ['Afundo com barra', 'passada'],
  Barbell_Walking_Lunge: ['Passada andando com barra'],
  Split_Squat_with_Dumbbells: ['Agachamento búlgaro / afundo estático', 'búlgaro'],
  Barbell_Hip_Thrust: ['Elevação pélvica com barra', 'hip thrust'],
  Barbell_Glute_Bridge: ['Ponte de glúteo com barra'],
  Single_Leg_Glute_Bridge: ['Ponte de glúteo unilateral'],
  Standing_Calf_Raises: ['Panturrilha em pé', 'gêmeos'],
  Seated_Calf_Raise: ['Panturrilha sentado', 'sóleo'],
  Calf_Press_On_The_Leg_Press_Machine: ['Panturrilha no leg press'],
  Plank: ['Prancha'],
  Crunches: ['Abdominal supra', 'abdominal'],
  Cable_Crunch: ['Abdominal na polia'],
  Hanging_Leg_Raise: ['Elevação de pernas na barra'],
  Reverse_Crunch: ['Abdominal infra'],
  'Sit-Up': ['Abdominal completo', 'sit-up'],
  Ab_Roller: ['Roda abdominal'],
  Russian_Twist: ['Giro russo', 'russian twist'],
  'One-Arm_Kettlebell_Swings': ['Swing unilateral com kettlebell'],
  'Palms-Up_Barbell_Wrist_Curl_Over_A_Bench': ['Rosca de punho'],
};

let cache = null;
let loading = null;

function normalize(e) {
  const pt = PT[e.id];
  const primary = e.primaryMuscles || [];
  return {
    id: e.id,
    name: pt ? pt[0] : e.name,
    nameEn: e.name,
    alt: pt ? pt.slice(1) : [],
    translated: !!pt,
    muscle: MUSCLE_MAP[primary[0]] || 'core',
    primary: primary.map((m) => MUSCLE_PT[m] || m),
    secondary: (e.secondaryMuscles || []).map((m) => MUSCLE_PT[m] || m),
    equipment: EQUIP_MAP[e.equipment] || 'outros',
    equipmentRaw: e.equipment,
    category: e.category,
    level: e.level,
    force: e.force,
    mechanic: e.mechanic,
    instructions: e.instructions || [],
    images: (e.images || []).map((p) => IMG_BASE + p),
    search: '',
  };
}

const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export async function loadLibrary() {
  if (cache) return cache;
  loading ||= fetch('data/exercises.json')
    .then((r) => r.json())
    .then((list) => {
      cache = list.map(normalize);
      cache.forEach((x) => {
        x.search = fold([x.name, x.nameEn, ...x.alt, MUSCLES[x.muscle], ...x.primary, ...x.secondary, EQUIPMENT[x.equipment], x.equipmentRaw].join(' '));
      });
      // Exercícios traduzidos (mais comuns) primeiro.
      cache.sort((a, b) => (b.translated - a.translated) || a.name.localeCompare(b.name, 'pt'));
      cache.byId = Object.fromEntries(cache.map((x) => [x.id, x]));
      return cache;
    });
  return loading;
}

export const getExercise = (id) => cache?.byId?.[id];

export function searchLibrary(lib, { q = '', muscle = '', equipment = '', level = '', force = '', category = '' } = {}) {
  const terms = fold(q).split(/\s+/).filter(Boolean);
  return lib.filter((x) =>
    (!muscle || x.muscle === muscle) &&
    (!equipment || x.equipment === equipment) &&
    (!level || x.level === level) &&
    (!force || x.force === force) &&
    (!category || x.category === category) &&
    terms.every((t) => x.search.includes(t)));
}

/** Alternativas: mesmo grupo principal e padrão de movimento; mesma mecânica e equipamento pontuam mais. */
export function alternatives(lib, ex, n = 6) {
  return lib
    .filter((x) => x.id !== ex.id && x.muscle === ex.muscle && x.category === ex.category)
    .map((x) => ({
      x,
      score: (x.force === ex.force) * 3 + (x.mechanic === ex.mechanic) * 2 + (x.equipment === ex.equipment) +
        (x.primary[0] === ex.primary[0]) * 3 + x.translated,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((a) => a.x);
}
