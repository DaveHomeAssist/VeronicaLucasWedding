// Practical help for planning the trip and for being there. The planners decide and book;
// this only lists what usually needs sorting, what to say, and what to know.
// Every fact names its source. Checked December 2026: look at them again before a trip.
const STATE = ['U.S. State Department', 'https://travel.state.gov/en/international-travel/travel-advisories/greece.html'];
const PLANET = ['Lonely Planet', 'https://www.lonelyplanet.com/articles/tips-greece-island-hopping'];
const BOATS = ['Ferryhopper', 'https://www.ferryhopper.com/en/blog/featured/ferries-greece-survival-guide'];
const ROUGH = ['Rough Guides', 'https://www.roughguides.com/greece/travel-advice'];

/** Things to sort on any trip. `on: 'athens'` only shows while Athens is on the route. */
export const BEFORE = [
  { id: 'flights', name: 'Flights to Greece and home', why: 'The two dates everything else hangs on.' },
  { id: 'valid', name: 'Passport dates', why: 'Valid for at least 3 months after the day you leave.', src: STATE },
  { id: 'etias', name: 'See if ETIAS has started', why: 'A €20 online permit for U.S. visitors, planned for the second quarter of 2027. Until it opens, no site can take a real application.', src: ['What is known', 'https://schengentraveler.com/etias-us-citizens/'], src2: ['Official site', 'https://travel-europe.europa.eu/'] },
  { id: 'cover', name: 'Travel medical insurance', why: 'Medical care is not free in Greece.', src: STATE },
];
export const AFTER = [
  { id: 'acropolis', name: 'Acropolis time slot', why: 'Busy dates can sell out weeks ahead.', on: 'athens', src: ['Official site and tickets', 'https://www.hh.gr/en/destinations/acropolis-of-athens/'] },
  { id: 'permit', name: 'International Driving Permit, if you want to drive', why: 'A U.S. license is enough by law, but many rental desks ask for the permit too. You can only get it before you leave, from AAA.', src: ['Greek City Times', 'https://greekcitytimes.com/2026/07/30/do-i-need-an-international-drivers-license-in-greece-3/'], src2: STATE },
];
export const FERRIES = ['Ferry times', 'https://www.ferryhopper.com/en/'];
export const GAP = { why: 'Leave some room before the flight. Wind or a strike can stop a boat at short notice.', src: PLANET };

const p = (who, gr, say, en) => ({ who, gr, say, en });
export const PHRASES = {
  basics: { label: 'Basics', lines: [
    p('Walking in, morning', 'Καλημέρα!', 'ka-lee-MEH-ra', 'Good morning!'),
    p('Walking in, evening', 'Καλησπέρα!', 'ka-lee-SPEH-ra', 'Good evening!'),
    p('Any time', 'Ευχαριστώ πολύ.', 'ef-kha-ree-STO po-LEE', 'Thank you very much.'),
    p('To get past, or say sorry', 'Συγγνώμη.', 'see-GHNO-mee', 'Excuse me. Sorry.'),
    p('When you are stuck', 'Μιλάτε αγγλικά;', 'mee-LA-teh an-glee-KA', 'Do you speak English?'),
    p('In a café', 'Πού είναι η τουαλέτα;', 'poo EE-neh ee too-a-LEH-ta', 'Where is the bathroom?'),
  ] },
  eat: { label: 'Eating', lines: [
    p('At the door', 'Ένα τραπέζι για δύο, παρακαλώ.', 'EH-na tra-PEH-zee ya DHEE-o, pa-ra-ka-LO', 'A table for two, please.'),
    p('Looking at the menu', 'Τι μας προτείνετε;', 'tee mas pro-TEE-neh-teh', 'What do you recommend?'),
    p('Before you order', 'Έχω αλλεργία στους ξηρούς καρπούς.', 'EH-kho a-ler-YEE-a stoos ksee-ROOS kar-POOS', 'I am allergic to nuts.'),
    p('Pointing at a jug', 'Πίνεται το νερό της βρύσης;', 'PEE-neh-teh to neh-RO tees VREE-sees', 'Is the tap water OK to drink?'),
    p('At the end', 'Τον λογαριασμό, παρακαλώ.', 'ton lo-ghar-yaz-MO, pa-ra-ka-LO', 'The bill, please.'),
    p('Paying', 'Δέχεστε κάρτες;', 'DHEH-kheh-steh KAR-tes', 'Do you take cards?'),
  ] },
  move: { label: 'On the move', lines: [
    p('At the port', 'Από πού φεύγει το πλοίο;', 'a-PO poo FEV-yee to PLEE-o', 'Where does the ferry leave from?'),
    p('At the port, waiting', 'Έχει καθυστέρηση;', 'EH-khee ka-thee-STEH-ree-see', 'Is it delayed?'),
    p('In the street', 'Πού είναι η στάση του λεωφορείου;', 'poo EE-neh ee STA-see too leh-o-fo-REE-oo', 'Where is the bus stop?'),
    p('At the front desk', 'Μπορείτε να μας καλέσετε ένα ταξί;', 'bo-REE-teh na mas ka-LEH-seh-teh EH-na ta-KSEE', 'Could you call us a taxi?'),
    p('To the driver', 'Σε αυτή τη διεύθυνση, παρακαλώ.', 'seh af-TEE tee dhee-EF-theen-see, pa-ra-ka-LO', 'To this address, please.'),
  ] },
  room: { label: 'Your room', lines: [
    p('Checking in', 'Έχουμε κράτηση.', 'EH-khoo-meh KRA-tee-see', 'We have a booking.'),
    p('Too early, or leaving late', 'Μπορούμε να αφήσουμε τις βαλίτσες μας εδώ;', 'bo-ROO-meh na a-FEE-soo-meh tees va-LEE-tses mas eh-DHO', 'Can we leave our bags here?'),
    p('At the front desk', 'Ποιος είναι ο κωδικός για το ίντερνετ;', 'pyos EE-neh o ko-dhee-KOS ya to EEN-ter-net', 'What is the internet password?'),
    p('On a hot night', 'Δεν λειτουργεί το κλιματιστικό.', 'dhen lee-toor-YEE to klee-ma-tee-stee-KO', 'The air conditioning is not working.'),
  ] },
  help: { label: 'Help', lines: [
    p('Loudly', 'Βοήθεια!', 'vo-EE-thee-a', 'Help!'),
    p('To anyone', 'Χρειαζόμαστε γιατρό.', 'khree-a-ZO-ma-steh ya-TRO', 'We need a doctor.'),
    p('To anyone', 'Πού είναι το φαρμακείο;', 'poo EE-neh to far-ma-KEE-o', 'Where is the pharmacy?'),
    p('Pointing', 'Πονάει εδώ.', 'po-NA-ee eh-DHO', 'It hurts here.'),
    p('At the police station', 'Χάσαμε τα διαβατήρια.', 'KHA-sa-meh ta dhee-a-va-TEE-ree-a', 'We lost our passports.'),
  ] },
};

export const KNOW = [
  { title: 'In an emergency, call 112', text: 'It works for police and an ambulance. With a U.S. passport, the embassy in Athens answers day and night on +30 210 721 2951.', calls: [['Call 112', 'tel:112'], ['Call the embassy', 'tel:+302107212951']], src: STATE },
  { title: 'Boat days', text: 'Be at the port an hour before, with the ticket and its QR code ready. Take a seasickness pill along even in summer. The dry north wind, the meltemi, can upset schedules from June to August.', src: BOATS, src2: PLANET },
  { title: 'If a boat is cancelled', text: 'You can usually swap to a ticket of the same value or ask for a refund. Keep any paper ticket, because it has to go back.', src: ['Ferryhopper', 'https://www.ferryhopper.com/en/faq/section/ferry-cancellation-weather'] },
  { title: 'Water', text: 'Tap water is safe in Athens and on many bigger islands. On smaller ones, Santorini included, ask first or buy bottled.', src: ROUGH, src2: ['World Nomads', 'https://www.worldnomads.com/travel-safety/europe/greece/toilets-in-greece-water-safety'] },
  { title: 'Bathrooms', text: 'Paper goes in the bin beside the toilet, not down it, unless a sign says otherwise.', src: ['World Nomads', 'https://www.worldnomads.com/travel-safety/europe/greece/toilets-in-greece-water-safety'] },
  { title: 'Paying and tipping', text: 'Cards work in most places. Carry some cash for villages and small tavernas. Round up, or leave 5 to 10 percent in a restaurant.', src: ROUGH },
  { title: 'The nightly room fee', text: 'Rooms carry a climate fee, listed at €2 to €15 a night for the room from April to October. Check if your price includes it.', src: ['ADAC, in German', 'https://www.adac.de/news/griechenland-klimasteuer-2026/'] },
  { title: 'Sundays', text: 'On most islands, bakeries, fuel stations and supermarkets may close by midday or stay shut. Shop on Saturday.', src: ROUGH },
  { title: 'Pharmacies', text: 'Look for the green cross. Pharmacists can often help with small problems, and many speak English.', src: ROUGH },
  { title: 'Heat and fire', text: 'Stay out of strong sun from 11 to 5. Starting a wildfire is a crime, even by accident, so take care with cigarettes and flames.', src: STATE },
  { title: 'Scooters and quads', text: 'Helmets are the law. Rental insurance often covers only damage to other people, so ask before you ride.', src: STATE },
  { title: 'Churches and ruins', text: 'Cover shoulders and knees in churches and monasteries. Never pocket anything from an ancient site, however small.', src: ROUGH, src2: STATE },
];
/** Map searches that open around wherever the phone is. */
export const NEARBY = ['Bakery', 'Taverna', 'Supermarket', 'Pharmacy', 'ATM', 'Beach', 'Bus stop'];
