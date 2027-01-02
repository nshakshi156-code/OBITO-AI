import { facts } from './practiceFacts';

export interface PracticeCard {
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  generated?: boolean;
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function practiceBank(id: string): PracticeCard[] {
  const cards: PracticeCard[] = [];
  function number(prompt: string, value: number, explanation: string) {
    const answer = String(value);
    const start = prompt.includes("quarter-turns") ? 0 : Math.max(0, value - Math.floor(Math.random() * 4));
    const options = Array.from({length: 4}, (_, i) => String(start + i));
    cards.push({prompt, answer, options, explanation});
  }
  if (Object.prototype.hasOwnProperty.call(facts, id)) {
    const pairs = facts[id].split('|').map(pair => pair.split(':'));
    const [forward, reverse] = id === 'element-explorer'
      ? ['Which symbol represents', 'Which element has the symbol']
      : id === 'gk-shinobi-trivia'
        ? ['What is the capital of', 'Which country has this capital']
        : ['Which description matches', 'Which term fits this clue'];
    for (const pair of pairs) {
      for (const side of [0, 1]) {
        const answer = pair[1-side];
        cards.push({
          prompt: (side ? reverse : forward) + ' — ' + pair[side] + '?',
          options: [answer, ...shuffle(pairs.filter(x => x !== pair)).slice(0,3).map(x => x[1-side])],
          answer, explanation: pair.join(' — ') + '.',
        });
      }
    }
    return cards;
  }
  for (let n = 2; n <= 14; n++) {
    const m = n + 3;
    const p = n * m;
    switch (id) {
      case 'number-ninja':
        number(`What is the remainder when ${p+n} is divided by ${m}?`, n, `${p+n} = ${n} × ${m} + ${n}.`);
        number(`Find the greatest common divisor of ${2*n} and ${3*n}.`, n, 'Remove the common factor. The remaining factors 2 and 3 are coprime.');
        number(`What is the smallest multiple of ${n} strictly above ${n*4}?`, n*5, 'Go from the fourth to the fifth multiple.');
        number(`How many positive divisors does 2^${n} have?`, n+1, 'Count powers of 2 from exponent zero through the given exponent.');
        break;
      case 'equation-master':
        number(`Solve ${n}x + 3 = ${p+3}.`, m, `Subtract 3 and divide by ${n}.`);
        number(`Solve x / ${m} = ${n}.`, p, 'Multiply both sides by the denominator.');
        number(`If 2(x − ${n}) = 8, find x.`, n+4, 'Divide by 2, then add the number inside the brackets.');
        number(`Solve 3x = 2x + ${m}.`, m, 'Subtract 2x from each side.');
        break;
      case 'geometry-quest':
        number(`A rectangle is ${m} cm by ${n} cm. Find its area in cm².`, p, 'Multiply length by width.');
        number(`A square has side ${n} cm. Find its perimeter in cm.`, 4*n, 'Add four equal sides.');
        number(`Two triangle angles are 60° and ${n*3}°. Find the third in degrees.`, 120-3*n, 'Subtract both angles from 180°.');
        number(`A cube has edge ${n} cm. Find its volume in cm³.`, n**3, 'Cube the edge length.');
        break;
      case 'fraction-battle':
        number(`What is 1/${n} of ${p}?`, m, `Divide ${p} by ${n}.`);
        number(`Fill the numerator: 1/3 = ?/${3*n}.`, n, 'Multiply both numerator and denominator by the same factor.');
        number(`Reduce ${n}/${n*m}. What is the new denominator?`, m, `Divide both parts by ${n}.`);
        number(`What is 3/4 of ${4*m}?`, 3*m, 'Divide by 4 and multiply by 3.');
        break;
      case 'mental-math-arena':
        number(`Compute ${10*n+9} + ${m} mentally.`,10*n+9+m,'Add one first to reach a multiple of ten, then add the rest.');
        number(`What is ${n} × 99?`,99*n,'Multiply by 100 and subtract the original number.');
        number(`Halve ${2*p}.`,p,'Split the number into two equal parts.');
        number(`Find 25% of ${4*n}.`,n,'A quarter is one of four equal parts.');
        break;
      case 'final-mastery-temple':
        number(`A bike covers ${p} km in ${n} hours. Average speed in km/h?`, m, 'Average speed equals distance divided by time.');
        number(`A ₹${20*n} book is discounted by 15%. How many rupees do you save?`, 3*n, 'Add 10% and 5% of the price.');
        number(`What is the mean of ${n}, ${m} and ${m+3}?`, m, 'The three values are equally spaced around the middle value.');
        number(`How many steps do ${n} loops of ${m} steps take altogether?`, p, 'Multiply the two counts.');
        break;
      case 'pattern-hunter':
        number(`Keep adding the same number: ${n}, ${2*n}, ${3*n}, …`,4*n,'Add the common difference once more.');
        number(`Keep doubling: ${n}, ${2*n}, ${4*n}, …`,8*n,'Multiply the last term by 2.');
        number(`Continue the consecutive squares: ${n*n}, ${(n+1)**2}, ${(n+2)**2}, …`,m*m,'Increase the base by one and square it.');
        number(`Add the previous two terms: 1, ${n}, ${n+1}, …`,2*n+1,'Sum the last two terms.');
        break;
      case 'logic-grid':
        number(`A line has ${2*m} people. Your position from the left is ${n}. Position from the right?`, 2*m-n+1,'Subtract your position from the total and add one.');
        number(`A ${n} by ${m} grid has one blocked cell in each row of ${m}. How many cells are open?`,p-n,'Subtract the number of rows from the total cells.');
        number(`A robot faces north and turns right ${n} quarter-turns. How many clockwise quarter-turns from north is it now (0–3)?`,n%4,'Take the number of turns modulo 4.');
        number(`A box has ${n} colours of beads, many of each. How many blind picks guarantee a matching pair?`,n+1,'After one of each colour the next pick must repeat a colour.');
        break;
      case 'physics-puzzle-arena':
        number(`A ${n} kg cart accelerates at ${m} m/s². Net force in N?`,p,'Use F = ma.');
        number(`A constant force of ${m} N moves a box ${n} m along the force. Work in J?`,p,'Multiply force by displacement along the force.');
        number(`A ${p} g block occupies ${m} cm³. Density in g/cm³?`,n,'Divide mass by volume.');
        number(`A motor does ${p} J of work in ${n} s. Average power in W?`,m,'Power equals work divided by time.');
        break;
      case 'academy-entrance':
        number(`For x² − ${n}x + 1 = 0, find the discriminant.`,n*n-4,`b² − 4ac = ${n}² − 4.`);
        number(`Find the sum of the roots of x² − ${m}x + ${n} = 0.`,m,'The sum is −b/a.');
        number(`Find the product of the roots of x² − ${n+m}x + ${p} = 0.`,p,'The product is c/a.');
        number(`For x² − ${2*n}x + c = 0 to have a repeated root, find c.`,n*n,'Set b² − 4ac equal to zero.');
        break;
      case 'mathematics-mountain':
        number(`Opposite = ${n}, hypotenuse = 20. Find 20 sin θ.`,n,'Multiply opposite / hypotenuse by 20.');
        number(`Adjacent = ${m}, hypotenuse = 25. Find 50 cos θ.`,2*m,'Multiply adjacent / hypotenuse by 50.');
        number(`A right triangle has legs ${3*n} and ${4*n}. Find its hypotenuse.`,5*n,'Use the Pythagorean theorem.');
        number(`tan θ = ${n}/3. The adjacent leg is 6. Find the opposite leg.`,2*n,'Multiply the adjacent side by tan θ.');
        break;
      case 'science-lab-zone':
        number(`A ray hits a plane mirror at ${5*n}° to the normal. Reflection angle in degrees?`,5*n,'Reflection and incidence angles are equal.');
        number(`A ray meets a mirror at ${4*n}° to its surface. Incidence angle in degrees?`,90-4*n,'Measure from the normal, perpendicular to the surface.');
        number(`An object is ${n} cm in front of a plane mirror. Distance to its image in cm?`,2*n,'The image is the same distance behind the mirror.');
        number(`A spherical mirror has radius of curvature ${2*m} cm. Focal length magnitude in cm?`,m,'For paraxial rays the focal length magnitude is half the radius.');
        break;
      case 'coding-dimension':
        number(`Push ${n} then ${m} onto a stack. What does pop return?`,m,'A stack removes the most recent entry first.');
        number(`Enqueue ${n} then ${m} in an empty FIFO queue. What leaves first?`,n,'A queue removes the earliest entry first.');
        number(`A zero-based array has ${p} entries. Last valid index?`,p-1,'Start counting at zero.');
        number(`Push ${m} values onto an empty stack then pop 2. How many remain?`,m-2,'Each pop removes one entry.');
        break;
      case 'robotics-arena':
        number(`Apply ${p} V across ${m} Ω. Current in A?`,n,'Ohm’s law gives I = V/R.');
        number(`A ${n} Ω resistor carries ${m} A. Voltage in V?`,p,'Multiply resistance by current.');
        number(`Two ${n} Ω resistors are in series. Total resistance in Ω?`,2*n,'Add resistances in series.');
        number(`A sensor takes ${m} samples each second for ${n} seconds. Total samples?`,p,'Multiply sampling rate by duration.');
        break;
    }
  }
  return cards;
}
