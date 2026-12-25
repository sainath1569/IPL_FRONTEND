// Player portraits for the landing page. All from Wikimedia Commons under free licences; cropped to 4:5 head-and-shoulders.
// GODL-India = Government Open Data License – India (attribution required; accepted as a free licence on Commons).
import kohli from '../../assets/players/kohli-rcb.webp';
import rohit from '../../assets/players/rohit-mi.webp';
import bumrah from '../../assets/players/bumrah.webp';
import pant from '../../assets/players/pant.webp';
import gill from '../../assets/players/gill.webp';
import rashid from '../../assets/players/rashid.webp';
import hardik from '../../assets/players/hardik.webp';

const PMO = "Prime Minister's Office of India";

export const PHOTOS = {
  // supplied by the site owner (not from Commons), so it is left out of the Commons credit line
  'Virat Kohli': { src: kohli, own: true },
  'Rohit Sharma': { src: rohit, own: true },
  'Jasprit Bumrah': { src: bumrah, author: PMO, license: 'GODL-India', file: 'File:Jasprit_Bumrah_in_PMO_New_Delhi.jpg' },
  'Rishabh Pant': { src: pant, author: PMO, license: 'GODL-India', file: 'File:Rishabh_Pant.jpg' },
  'Shubman Gill': { src: gill, author: 'Bollywood Hungama', license: 'CC BY 3.0', file: 'File:Shubman_Gill_2023_(cropped).jpg' },
  'Rashid Khan': { src: rashid, author: 'Afghanistan Cricket Board', license: 'CC BY 3.0', file: 'File:Rashid_Khan.jpg' },
  'Hardik Pandya': { src: hardik, author: PMO, license: 'GODL-India', file: 'File:Hardik_Pandya_in_PMO_New_Delhi.jpg' },
};

export const commonsUrl = (file) => `https://commons.wikimedia.org/wiki/${encodeURI(file)}`;
