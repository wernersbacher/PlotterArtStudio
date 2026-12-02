// Papierformate und nominale Stiftbreiten in mm für Foto und Vintage.
const PAPER = {
  a6: [105, 148, 'A6'],
  a5: [148, 210, 'A5'],
  a4: [210, 297, 'A4'],
  q20: [200, 200, '20×20 cm'],
  matte: [290, 290, 'Matte 12×12 (voll)'],
};

const STIFTE = [
  ['cricut-xf', 'Cricut Extra Fine Point (0,3)', 0.3],
  ['cricut-f', 'Cricut Fine Point (0,4)', 0.4],
  ['cricut-m', 'Cricut Medium Point (1,0)', 1.0],
  ['fl-01', 'Fineliner 0,1', 0.1],
  ['fl-02', 'Fineliner 0,2', 0.2],
  ['fl-03', 'Fineliner 0,3', 0.3],
  ['fl-05', 'Fineliner 0,5', 0.5],
  ['fl-08', 'Fineliner 0,8', 0.8],
  ['gel', 'Gelstift 0,5', 0.5],
  ['filz', 'Filzstift dick (1,5)', 1.5],
  ['eigen', 'eigene Breite', null],
];
