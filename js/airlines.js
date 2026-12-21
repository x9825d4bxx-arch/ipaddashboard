/* ICAO airline prefix -> [IATA code, name, badge background, badge text].
   Badge colours are simple brand-ish colours, not logos. */
window.AIRLINES = {
  AAL: ['AA', 'American Airlines', '#0078D2', '#FFFFFF'],
  DAL: ['DL', 'Delta Air Lines', '#C8102E', '#FFFFFF'],
  UAL: ['UA', 'United Airlines', '#005DAA', '#FFFFFF'],
  JBU: ['B6', 'JetBlue', '#0033A0', '#FFFFFF'],
  ASA: ['AS', 'Alaska Airlines', '#01426A', '#FFFFFF'],
  SWA: ['WN', 'Southwest', '#304CB2', '#FFBF27'],
  NKS: ['NK', 'Spirit', '#FFE600', '#000000'],
  FFT: ['F9', 'Frontier', '#00703C', '#FFFFFF'],
  AAY: ['G4', 'Allegiant', '#003B5C', '#F7A800'],
  HAL: ['HA', 'Hawaiian', '#5E2A84', '#FFFFFF'],
  SCX: ['SY', 'Sun Country', '#F26B21', '#FFFFFF'],
  MXY: ['MX', 'Breeze', '#0D3A6E', '#FFFFFF'],
  EDV: ['9E', 'Endeavor (Delta Connection)', '#C8102E', '#FFFFFF'],
  RPA: ['YX', 'Republic Airways', '#2A4B8D', '#FFFFFF'],
  ENY: ['MQ', 'Envoy (American Eagle)', '#0078D2', '#FFFFFF'],
  SKW: ['OO', 'SkyWest', '#1F3B70', '#FFFFFF'],
  PDT: ['PT', 'Piedmont', '#0078D2', '#FFFFFF'],
  JIA: ['OH', 'PSA Airlines', '#0078D2', '#FFFFFF'],
  GJS: ['G7', 'GoJet', '#005DAA', '#FFFFFF'],
  ASH: ['YV', 'Mesa Airlines', '#005DAA', '#FFFFFF'],
  CPZ: ['C5', 'CommutAir', '#005DAA', '#FFFFFF'],
  ACA: ['AC', 'Air Canada', '#D22630', '#FFFFFF'],
  JZA: ['QK', 'Air Canada Jazz', '#D22630', '#FFFFFF'],
  WJA: ['WS', 'WestJet', '#00A6C8', '#FFFFFF'],
  ROU: ['RV', 'Air Canada Rouge', '#D22630', '#FFFFFF'],
  BAW: ['BA', 'British Airways', '#075AAA', '#FFFFFF'],
  VIR: ['VS', 'Virgin Atlantic', '#DA0530', '#FFFFFF'],
  EIN: ['EI', 'Aer Lingus', '#006272', '#FFFFFF'],
  AFR: ['AF', 'Air France', '#002157', '#FFFFFF'],
  KLM: ['KL', 'KLM', '#00A1DE', '#FFFFFF'],
  DLH: ['LH', 'Lufthansa', '#F9BA00', '#05164D'],
  SWR: ['LX', 'Swiss', '#E30613', '#FFFFFF'],
  AUA: ['OS', 'Austrian', '#E30613', '#FFFFFF'],
  BEL: ['SN', 'Brussels Airlines', '#002B5C', '#FFFFFF'],
  EWG: ['EW', 'Eurowings', '#A1005C', '#FFFFFF'],
  CFG: ['DE', 'Condor', '#FFCC00', '#000000'],
  IBE: ['IB', 'Iberia', '#D7192D', '#FFCC00'],
  IBS: ['I2', 'Iberia Express', '#D7192D', '#FFFFFF'],
  AEA: ['UX', 'Air Europa', '#0B2C7B', '#FFFFFF'],
  VLG: ['VY', 'Vueling', '#FFCC00', '#333333'],
  ITY: ['AZ', 'ITA Airways', '#0B3D91', '#FFFFFF'],
  TAP: ['TP', 'TAP Air Portugal', '#00A651', '#FFFFFF'],
  SAS: ['SK', 'SAS', '#000F9F', '#FFFFFF'],
  FIN: ['AY', 'Finnair', '#0B1560', '#FFFFFF'],
  ICE: ['FI', 'Icelandair', '#003A7D', '#FFC800'],
  NOZ: ['DY', 'Norwegian', '#D81939', '#FFFFFF'],
  LOT: ['LO', 'LOT Polish', '#11397E', '#FFFFFF'],
  THY: ['TK', 'Turkish Airlines', '#C70A0C', '#FFFFFF'],
  ELY: ['LY', 'El Al', '#0B2E6F', '#FFFFFF'],
  UAE: ['EK', 'Emirates', '#D71921', '#FFFFFF'],
  ETD: ['EY', 'Etihad', '#BD8B13', '#FFFFFF'],
  QTR: ['QR', 'Qatar Airways', '#5C0632', '#FFFFFF'],
  SVA: ['SV', 'Saudia', '#006C35', '#FFFFFF'],
  MSR: ['MS', 'EgyptAir', '#0D2D6C', '#FFFFFF'],
  RAM: ['AT', 'Royal Air Maroc', '#C1272D', '#FFFFFF'],
  ETH: ['ET', 'Ethiopian', '#078930', '#FCDD09'],
  KQA: ['KQ', 'Kenya Airways', '#B5121B', '#FFFFFF'],
  RJA: ['RJ', 'Royal Jordanian', '#1B1B1B', '#C9A55A'],
  KAC: ['KU', 'Kuwait Airways', '#0D4C92', '#FFFFFF'],
  PIA: ['PK', 'PIA', '#006A4E', '#FFFFFF'],
  AIC: ['AI', 'Air India', '#DA251C', '#FFFFFF'],
  UZB: ['HY', 'Uzbekistan Airways', '#0A5EB0', '#FFFFFF'],
  CPA: ['CX', 'Cathay Pacific', '#006564', '#FFFFFF'],
  CAL: ['CI', 'China Airlines', '#D3A9B4', '#14213D'],
  EVA: ['BR', 'EVA Air', '#00754A', '#F7A800'],
  CCA: ['CA', 'Air China', '#E30613', '#FFFFFF'],
  CES: ['MU', 'China Eastern', '#1C3F94', '#FFFFFF'],
  CSN: ['CZ', 'China Southern', '#0F68B1', '#FFFFFF'],
  CXA: ['MF', 'Xiamen Airlines', '#0059A8', '#FFFFFF'],
  HXA: ['HU', 'Hainan Airlines', '#D71A21', '#FFD200'],
  JAL: ['JL', 'Japan Airlines', '#CC0000', '#FFFFFF'],
  ANA: ['NH', 'ANA', '#13448F', '#FFFFFF'],
  KAL: ['KE', 'Korean Air', '#00A5E5', '#FFFFFF'],
  AAR: ['OZ', 'Asiana', '#5A5A5A', '#FFFFFF'],
  SIA: ['SQ', 'Singapore Airlines', '#F99F1C', '#1D2F6F'],
  PAL: ['PR', 'Philippine Airlines', '#003D7C', '#FFFFFF'],
  QFA: ['QF', 'Qantas', '#E40000', '#FFFFFF'],
  ANZ: ['NZ', 'Air New Zealand', '#000000', '#FFFFFF'],
  AMX: ['AM', 'Aeroméxico', '#0B2343', '#FFFFFF'],
  VOI: ['Y4', 'Volaris', '#A12885', '#FFFFFF'],
  CMP: ['CM', 'Copa Airlines', '#00529B', '#FFFFFF'],
  AVA: ['AV', 'Avianca', '#E1251B', '#FFFFFF'],
  LAN: ['LA', 'LATAM', '#1B0088', '#FFFFFF'],
  TAM: ['JJ', 'LATAM Brasil', '#1B0088', '#FFFFFF'],
  ARG: ['AR', 'Aerolíneas Argentinas', '#00A3E0', '#FFFFFF'],
  GLO: ['G3', 'GOL', '#FF7020', '#FFFFFF'],
  AZU: ['AD', 'Azul', '#1E3D8F', '#FFFFFF'],
  BWA: ['BW', 'Caribbean Airlines', '#0D2B5B', '#FFFFFF'],
  CAY: ['KX', 'Cayman Airways', '#1C3F94', '#FFFFFF'],
  BHS: ['UP', 'Bahamasair', '#00A3AD', '#FFFFFF'],
  FDX: ['FX', 'FedEx', '#4D148C', '#FF6600'],
  UPS: ['5X', 'UPS', '#351C15', '#FFB500'],
  GTI: ['5Y', 'Atlas Air', '#0B2C5F', '#FFFFFF'],
  ABX: ['GB', 'ABX Air', '#2A3850', '#FFFFFF'],
  CLX: ['CV', 'Cargolux', '#E2001A', '#FFFFFF'],
  CKS: ['K4', 'Kalitta Air', '#B5121B', '#FFFFFF'],
  NCA: ['KZ', 'Nippon Cargo', '#003C82', '#FFFFFF'],
  GEC: ['LH', 'Lufthansa Cargo', '#F9BA00', '#05164D'],
  BOX: ['3S', 'AeroLogic', '#2A3850', '#FFFFFF'],
  EJA: ['', 'NetJets', '#2A3850', '#FFFFFF'],
  LXJ: ['', 'Flexjet', '#2A3850', '#FFFFFF'],
  XOJ: ['', 'XO', '#2A3850', '#FFFFFF']
};

/* Parse an ADS-B callsign like "DAL425" into airline + flight number. */
window.parseCallsign = function (cs) {
  cs = (cs || '').trim().toUpperCase();
  const m = /^([A-Z]{3})(\d{1,4}[A-Z]{0,2})$/.exec(cs);
  if (m) {
    const a = window.AIRLINES[m[1]];
    const num = m[2].replace(/^0+(?=\d)/, '');
    if (a) {
      return { icao: m[1], iata: a[0], airline: a[1], bg: a[2], fg: a[3], flight: a[0] ? a[0] + ' ' + num : m[1] + ' ' + num, code: a[0] || m[1].slice(0, 2), known: true };
    }
    return { icao: m[1], iata: '', airline: '', bg: '#2A3850', fg: '#FFFFFF', flight: m[1] + ' ' + num, code: m[1].slice(0, 2), known: false };
  }
  return { icao: '', iata: '', airline: cs ? 'Private / GA' : 'Unknown', bg: '#2A3850', fg: '#FFFFFF', flight: cs || '—', code: '•', known: false };
};

/* ICAO aircraft type designator -> readable model name. */
window.AIRCRAFT = {
  A19N: 'Airbus A319neo', A20N: 'Airbus A320neo', A21N: 'Airbus A321neo', A318: 'Airbus A318', A319: 'Airbus A319', A320: 'Airbus A320', A321: 'Airbus A321',
  A332: 'Airbus A330-200', A333: 'Airbus A330-300', A338: 'Airbus A330-800neo', A339: 'Airbus A330-900neo', A343: 'Airbus A340-300', A346: 'Airbus A340-600',
  A359: 'Airbus A350-900', A35K: 'Airbus A350-1000', A388: 'Airbus A380', BCS1: 'Airbus A220-100', BCS3: 'Airbus A220-300',
  B712: 'Boeing 717', B733: 'Boeing 737-300', B734: 'Boeing 737-400', B737: 'Boeing 737-700', B738: 'Boeing 737-800', B739: 'Boeing 737-900',
  B37M: 'Boeing 737 MAX 7', B38M: 'Boeing 737 MAX 8', B39M: 'Boeing 737 MAX 9', B3XM: 'Boeing 737 MAX 10',
  B744: 'Boeing 747-400', B748: 'Boeing 747-8', B74F: 'Boeing 747 Freighter', B752: 'Boeing 757-200', B753: 'Boeing 757-300',
  B762: 'Boeing 767-200', B763: 'Boeing 767-300', B764: 'Boeing 767-400', B772: 'Boeing 777-200', B77L: 'Boeing 777-200LR', B77W: 'Boeing 777-300ER', B778: 'Boeing 777-8', B779: 'Boeing 777-9',
  B788: 'Boeing 787-8', B789: 'Boeing 787-9', B78X: 'Boeing 787-10',
  E170: 'Embraer 170', E75L: 'Embraer 175', E75S: 'Embraer 175', E190: 'Embraer 190', E195: 'Embraer 195', E290: 'Embraer E190-E2', E295: 'Embraer E195-E2',
  E135: 'Embraer ERJ-135', E145: 'Embraer ERJ-145', CRJ2: 'Bombardier CRJ200', CRJ7: 'Bombardier CRJ700', CRJ9: 'Bombardier CRJ900', CRJX: 'Bombardier CRJ1000',
  DH8D: 'Dash 8 Q400', AT72: 'ATR 72', AT76: 'ATR 72-600', MD11: 'McDonnell Douglas MD-11', A306: 'Airbus A300-600', A30F: 'Airbus A300 Freighter',
  C172: 'Cessna 172', C182: 'Cessna 182', C208: 'Cessna Caravan', C25A: 'Cessna Citation CJ2', C25B: 'Cessna Citation CJ3', C56X: 'Cessna Citation Excel', C68A: 'Cessna Citation Latitude', C700: 'Cessna Citation Longitude', C750: 'Cessna Citation X',
  CL30: 'Challenger 300', CL35: 'Challenger 350', CL60: 'Challenger 600', GLEX: 'Global Express', GL5T: 'Global 5000', GL7T: 'Global 7500',
  GLF4: 'Gulfstream IV', GLF5: 'Gulfstream V', GLF6: 'Gulfstream G650', G280: 'Gulfstream G280', E55P: 'Embraer Phenom 300', E50P: 'Embraer Phenom 100', E545: 'Embraer Legacy 450', E550: 'Embraer Praetor 600',
  PC12: 'Pilatus PC-12', PC24: 'Pilatus PC-24', SR22: 'Cirrus SR22', SF50: 'Cirrus Vision Jet', PA28: 'Piper Cherokee', P28A: 'Piper Cherokee', BE20: 'Beech King Air 200', BE35: 'Beech Bonanza', BE36: 'Beech Bonanza',
  F2TH: 'Falcon 2000', FA7X: 'Falcon 7X', FA8X: 'Falcon 8X', LJ45: 'Learjet 45', LJ60: 'Learjet 60', H25B: 'Hawker 800',
  R44: 'Robinson R44', R66: 'Robinson R66', EC35: 'Airbus H135', EC45: 'Airbus H145', AS50: 'Airbus H125', S76: 'Sikorsky S-76', A109: 'Leonardo AW109', A139: 'Leonardo AW139', B407: 'Bell 407', B06: 'Bell 206'
};
window.aircraftName = function (t, desc) {
  t = (t || '').toUpperCase();
  if (window.AIRCRAFT[t]) return window.AIRCRAFT[t];
  if (desc) return desc.replace(/\b([A-Z])([A-Z]+)\b/g, (m, a, b) => a + b.toLowerCase());
  return t || '';
};
