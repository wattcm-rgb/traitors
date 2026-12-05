// Ready-made quizzes Oleg can add with one tap (and use as examples).
const Q = (q, options, answer, level = 'all', category = null) => ({ q, options: Object.fromEntries(options.map((o, i) => [i, o])), answer, level, category, time: null });

export const SAMPLE_QUIZZES = [
  {
    title: 'Castle Warm-Up',
    questions: [
      Q('Which animal is on the Scottish royal coat of arms?', ['Lion', 'Unicorn', 'Stag', 'Eagle'], 1, 'all', 'Scotland'),
      Q('How many sides does a hexagon have?', ['5', '6', '7', '8'], 1, 'kid', 'Maths'),
      Q('What is the largest planet in our solar system?', ['Saturn', 'Neptune', 'Jupiter', 'Earth'], 2, 'all', 'Space'),
      Q('Which country gave the Statue of Liberty to the USA?', ['Spain', 'France', 'Italy', 'Britain'], 1, 'adult', 'History'),
      Q('What colour do you get by mixing blue and yellow?', ['Purple', 'Orange', 'Green', 'Brown'], 2, 'kid', 'Art'),
      Q('In the TV show, what do the Faithful win if no Traitors remain?', ['A castle', 'The prize pot', 'A trophy', 'A holiday'], 1, 'all', 'The Traitors'),
      Q('Which is the longest river in the world (by most measures)?', ['Amazon', 'Nile', 'Yangtze', 'Mississippi'], 1, 'adult', 'Geography'),
      Q('How many players are in a football team on the pitch?', ['9', '10', '11', '12'], 2, 'kid', 'Sport'),
      Q('What is frozen water called?', ['Steam', 'Ice', 'Fog', 'Dew'], 1, 'kid', 'Science'),
      Q('Who painted the Mona Lisa?', ['Michelangelo', 'Van Gogh', 'Leonardo da Vinci', 'Picasso'], 2, 'all', 'Art'),
      Q('What is the chemical symbol for gold?', ['Go', 'Gd', 'Au', 'Ag'], 2, 'adult', 'Science'),
      Q('Which is the fastest land animal?', ['Lion', 'Cheetah', 'Horse', 'Greyhound'], 1, 'all', 'Nature'),
    ],
  },
  {
    title: 'Myths, Legends & Mysteries',
    questions: [
      Q('Which legendary creature is said to live in a Scottish loch?', ['Bigfoot', 'Nessie', 'The Kraken', 'The Yeti'], 1, 'all', 'Legends'),
      Q('In Greek myth, who could turn people to stone with a look?', ['Medusa', 'Athena', 'Hydra', 'Cyclops'], 0, 'all', 'Myths'),
      Q('What do vampires supposedly hate?', ['Chocolate', 'Garlic', 'Cheese', 'Music'], 1, 'kid', 'Legends'),
      Q('Which detective lived at 221B Baker Street?', ['Hercule Poirot', 'Miss Marple', 'Sherlock Holmes', 'Inspector Morse'], 2, 'all', 'Mysteries'),
      Q('King Arthur pulled which sword from the stone?', ['Excalibur', 'Durendal', 'Glamdring', 'Sting'], 0, 'all', 'Legends'),
      Q('Agatha Christie’s "And Then There Were None" is set on an island off which county?', ['Cornwall', 'Devon', 'Kent', 'Norfolk'], 1, 'adult', 'Mysteries'),
      Q('How many heads does a classic Hydra start with (in most retellings)?', ['3', '5', '9', '12'], 2, 'adult', 'Myths'),
      Q('What does a werewolf turn into?', ['A bat', 'A wolf', 'A bear', 'A cat'], 1, 'kid', 'Legends'),
      Q('Which famous ship was said to be "unsinkable"?', ['Mary Rose', 'Titanic', 'Lusitania', 'Cutty Sark'], 1, 'all', 'History'),
      Q('Where would you find the Sphinx?', ['Greece', 'Egypt', 'Mexico', 'India'], 1, 'kid', 'Geography'),
      Q('In the board game Cluedo, what is the name of the murder victim (UK edition)?', ['Dr Black', 'Mr Boddy', 'Lord Grey', 'Colonel Mustard'], 0, 'adult', 'Games'),
      Q('What do you call a group of crows?', ['A flock', 'A murder', 'A pack', 'A parliament'], 1, 'all', 'Nature'),
    ],
  },
];
