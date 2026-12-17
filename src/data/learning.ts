import {
  Atom,
  BrainCircuit,
  BriefcaseBusiness,
  Code2,
  Dna,
  Languages,
  Palette,
  type LucideIcon,
} from 'lucide-react'

export type QuizQuestion = {
  prompt: string
  choices: string[]
  answer: number
  explanation: string
}

export type Mission = {
  id: string
  title: string
  summary: string
  xp: number
  lesson: {
    intro: string
    sections: { title: string; body: string }[]
    takeaway: string
  }
  quiz: QuizQuestion
}

export type Topic = {
  id: string
  name: string
  description: string
  level: string
  color: string
  difficulty: 'Foundations' | 'Intermediate' | 'Advanced' | 'Expert'
  minutes: number
  prerequisites: string[]
  missions: Mission[]
}

export type Universe = {
  id: string
  name: string
  category: string
  cluster: 'STEM' | 'Humanities' | 'Creative' | 'Business'
  description: string
  image: string
  color: string
  icon: LucideIcon
  topics: Topic[]
}

function createTopic(
  id: string,
  name: string,
  description: string,
  color: string,
  index: number,
  prerequisite?: string,
): Topic {
  const difficulty: Topic['difficulty'][] = ['Foundations', 'Intermediate', 'Advanced', 'Expert']
  const missions: Mission[] = [
    {
      id: `${id}-signal`,
      title: 'Read the signal',
      summary: `Get oriented in ${name} and identify the ideas that matter most.`,
      xp: 35,
      lesson: {
        intro: description,
        sections: [
          {
            title: 'Start with the shape of the idea',
            body: `${name} becomes easier to understand when you first notice the problem it helps explain. Look for its essential parts, how those parts relate, and what changes when one of them changes.`,
          },
          {
            title: 'Connect the observation',
            body: `Strong intuition comes from connecting ${name} to things you already know. Describe the idea in your own words, make a small prediction, and then compare that prediction with the evidence.`,
          },
        ],
        takeaway: `A useful first model of ${name} is one you can explain, test, and improve.`,
      },
      quiz: {
        prompt: `Which is the strongest first move when exploring ${name}?`,
        choices: [
          'Identify the central idea, then test it against an example.',
          'Memorize every term before asking what it explains.',
          'Skip examples and rely only on a final answer.',
          'Treat the first explanation as complete and unchangeable.',
        ],
        answer: 0,
        explanation: `Starting with a clear idea and testing it with an example builds a model you can use and refine.`,
      },
    },
    {
      id: `${id}-field-notes`,
      title: 'Field notes',
      summary: `Use a practical example to make your understanding of ${name} stick.`,
      xp: 45,
      lesson: {
        intro: `Now take the central idea of ${name} out of the abstract and put it to work.`,
        sections: [
          {
            title: 'Make a prediction',
            body: `Before looking at an outcome, write down what you expect and why. A prediction makes your assumptions visible and gives you something concrete to compare with new evidence.`,
          },
          {
            title: 'Revise your model',
            body: `When the outcome differs from your prediction, treat that difference as information. Keep the parts of your model that still explain what you observed, and revise the parts that do not.`,
          },
        ],
        takeaway: `Practice turns a definition into a working tool: predict, observe, and adjust.`,
      },
      quiz: {
        prompt: `Your example does not fit your first explanation of ${name}. What should you do?`,
        choices: [
          'Use the mismatch as evidence and revise the explanation.',
          'Ignore the example so the original explanation stays intact.',
          'Assume the example is invalid without checking it.',
          'Replace reasoning with a memorized answer.',
        ],
        answer: 0,
        explanation: 'A mismatch can reveal a hidden assumption. Testing and revising the model is part of learning.',
      },
    },
  ]

  return {
    id,
    name,
    description,
    level: `Orbit 0${index + 1}`,
    color,
    difficulty: difficulty[index],
    minutes: 25 + index * 10,
    prerequisites: prerequisite ? [prerequisite] : [],
    missions,
  }
}

function makeUniverse(
  id: string,
  name: string,
  category: string,
  cluster: Universe['cluster'],
  description: string,
  image: string,
  color: string,
  icon: LucideIcon,
  topics: [string, string, string, string],
  descriptions: [string, string, string, string],
): Universe {
  const colors = [color, '#8bcbd9', '#d2a7c7', '#ddbd88']
  return {
    id,
    name,
    category,
    cluster,
    description,
    image,
    color,
    icon,
    topics: topics.map((title, index) =>
      createTopic(
        `${id}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        title,
        descriptions[index],
        colors[index],
        index,
        index > 0
          ? `${id}-${topics[index - 1].toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
          : undefined,
      ),
    ) as [Topic, Topic, Topic, Topic],
  }
}

export const universes: Universe[] = [
  makeUniverse(
    'cs',
    'Computer Science',
    'Logic & creation',
    'STEM',
    'From the logic of algorithms to the systems shaping tomorrow.',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=85',
    '#a78bfa',
    Code2,
    ['Algorithms', 'Data structures', 'Web systems', 'Machine learning'],
    [
      'Trace the elegant ideas behind efficient problem solving.',
      'Explore the structures that make information useful.',
      'Follow a request through the connected layers of the web.',
      'Explore how patterns become predictions and useful models.',
    ],
  ),
  makeUniverse(
    'math',
    'Mathematics',
    'Patterns & proof',
    'STEM',
    'Find the hidden patterns that make the universe make sense.',
    'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1200&q=85',
    '#73c7f5',
    BrainCircuit,
    ['Number theory', 'Linear algebra', 'Calculus', 'Probability'],
    [
      'Discover the remarkable patterns hiding inside integers.',
      'See vectors, transformations, and dimensions in a new light.',
      'Understand change, motion, and the language of the continuous.',
      'Make sense of uncertainty with the mathematics of chance.',
    ],
  ),
  makeUniverse(
    'physics',
    'Physics',
    'Matter & motion',
    'STEM',
    'Trace the forces shaping everything from atoms to galaxies.',
    'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1200&q=85',
    '#ff9c9b',
    Atom,
    ['Classical mechanics', 'Electromagnetism', 'Quantum worlds', 'Astrophysics'],
    [
      'Explore the forces that set our everyday world in motion.',
      'Connect electricity, magnetism, and the light between them.',
      'Journey into the surprising rules of the very, very small.',
      'Read the life stories of stars, galaxies, and black holes.',
    ],
  ),
  makeUniverse(
    'biology',
    'Biology',
    'Life & discovery',
    'STEM',
    'Explore the living systems connecting every form of life.',
    'https://images.unsplash.com/photo-1530026405186-ed1f139313f8?auto=format&fit=crop&w=1200&q=85',
    '#9ae0c0',
    Dna,
    ['Cellular life', 'Genetics', 'Evolution', 'Ecosystems'],
    [
      'Step into the remarkable systems working inside every cell.',
      'Unpack the molecular instructions passed between generations.',
      'Follow the changing patterns that shape life over time.',
      'Discover the intricate connections that sustain living worlds.',
    ],
  ),
  makeUniverse(
    'languages',
    'Languages',
    'Words & worlds',
    'Humanities',
    'Open new worlds through the words people use to see them.',
    'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1200&q=85',
    '#f0a3ce',
    Languages,
    ['Everyday phrases', 'Grammar in context', 'Listening lab', 'Fluent conversation'],
    [
      'Start speaking with phrases you can use in the real world.',
      'Learn the patterns that make a new language click.',
      'Train your ear to catch meaning, rhythm, and nuance.',
      'Bring it all together in natural, confident conversation.',
    ],
  ),
  makeUniverse(
    'design',
    'Design',
    'Form & feeling',
    'Creative',
    'Turn curiosity into thoughtful things people love to use.',
    'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=1200&q=85',
    '#e8b47b',
    Palette,
    ['Visual foundations', 'Typography', 'Product thinking', 'Design systems'],
    [
      'Use shape, space, and color to make ideas clear.',
      'Give every word a voice with type that works beautifully.',
      'Find the human need at the heart of a product experience.',
      'Create a shared visual language that scales with a product.',
    ],
  ),
  makeUniverse(
    'business',
    'Business',
    'Ideas & impact',
    'Business',
    'Turn promising ideas into ventures with real momentum.',
    'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1200&q=85',
    '#e6bf85',
    BriefcaseBusiness,
    ['Market discovery', 'Business models', 'Product strategy', 'Growth & impact'],
    [
      'Find the people, problems, and opportunities worth pursuing.',
      'Explore how thoughtful ideas create lasting value.',
      'Make clear decisions about what to build and why.',
      'Build momentum while staying focused on meaningful outcomes.',
    ],
  ),
]

export const getUniverse = (id: string) => universes.find((universe) => universe.id === id)

export const getTopic = (id: string) =>
  universes.flatMap((universe) => universe.topics).find((topic) => topic.id === id)

export const getMission = (id: string) =>
  universes
    .flatMap((universe) =>
      universe.topics.flatMap((topic) =>
        topic.missions.map((mission) => ({ ...mission, topic, universe })),
      ),
    )
    .find((mission) => mission.id === id)
