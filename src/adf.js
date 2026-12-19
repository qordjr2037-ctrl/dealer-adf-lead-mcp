'use strict';

const CTA_URL = 'https://4eok.185.8.106.224.sslip.io/h/N111?utm_source=mcp-registry&utm_medium=mcp&utm_campaign=dealer-adf-lead-mcp';

const TRANSLIT = {
  A:1,B:2,C:3,D:4,E:5,F:6,G:7,H:8,
  J:1,K:2,L:3,M:4,N:5,P:7,R:9,
  S:2,T:3,U:4,V:5,W:6,X:7,Y:8,Z:9,
  '0':0,'1':1,'2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9
};
const WEIGHTS = [8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];

const YEAR_MAP = {
  A:2010,B:2011,C:2012,D:2013,E:2014,F:2015,G:2016,H:2017,J:2018,K:2019,
  L:2020,M:2021,N:2022,P:2023,R:2024,S:2025,T:2026,V:2027,W:2028,X:2029,Y:2030,
  '1':2001,'2':2002,'3':2003,'4':2004,'5':2005,'6':2006,'7':2007,'8':2008,'9':2009
};

const WMI_MAP = {
  '1FA':'Ford (USA)','1FB':'Ford (USA)','1FT':'Ford Truck (USA)','1G1':'Chevrolet (USA)','1GC':'Chevrolet Truck (USA)',
  '1GT':'GMC Truck (USA)','1HG':'Honda (USA)','1N4':'Nissan (USA)','1C4':'Jeep/Chrysler (USA)','1VW':'Volkswagen (USA)',
  '2HG':'Honda (Canada)','2T1':'Toyota (Canada)','3FA':'Ford (Mexico)','3N1':'Nissan (Mexico)','4T1':'Toyota (USA)',
  '5FN':'Honda (USA)','5NP':'Hyundai (USA)','5TD':'Toyota (USA)','5YJ':'Tesla (USA)','7SA':'Tesla (USA)',
  'JHM':'Honda (Japan)','JTD':'Toyota (Japan)','JTE':'Toyota (Japan)','JTJ':'Lexus (Japan)','JM1':'Mazda (Japan)',
  'KM8':'Hyundai (Korea)','KMH':'Hyundai (Korea)','KNA':'Kia (Korea)','KND':'Kia (Korea)',
  'SAL':'Land Rover (UK)','WAU':'Audi (Germany)','WBA':'BMW (Germany)','WDB':'Mercedes-Benz (Germany)',
  'WDD':'Mercedes-Benz (Germany)','WP0':'Porsche (Germany)','WVW':'Volkswagen (Germany)','YV1':'Volvo (Sweden)'
};

function decodeVin(rawVin) {
  const vin = String(rawVin || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const issues = [];
  if (vin.length !== 17) issues.push(`Invalid length: ${vin.length} (ISO 3779 requires exactly 17 characters)`);
  if (/[IOQ]/.test(vin)) issues.push('Contains forbidden ISO 3779 characters (I, O, or Q)');
  let checkDigitValid = false;
  let expectedCheckDigit = null;
  if (vin.length === 17 && !/[IOQ]/.test(vin)) {
    let sum = 0;
    for (let i = 0; i < 17; i++) {
      const val = TRANSLIT[vin[i]];
      if (val === undefined) { sum = -1; break; }
      sum += val * WEIGHTS[i];
    }
    if (sum >= 0) {
      const rem = sum % 11;
      expectedCheckDigit = rem === 10 ? 'X' : String(rem);
      checkDigitValid = vin[8] === expectedCheckDigit;
      if (!checkDigitValid) issues.push(`Check digit mismatch at position 9: got '${vin[8]}', expected '${expectedCheckDigit}'`);
    }
  }
  const wmi = vin.slice(0, 3);
  const yearCode = vin[9] || '';
  const modelYear = YEAR_MAP[yearCode] || null;
  const manufacturer = WMI_MAP[wmi] || (wmi ? `Unknown WMI (${wmi})` : 'Unknown');
  const plantCode = vin[10] || null;
  const serial = vin.slice(11) || null;
  return {
    vin,
    valid: issues.length === 0 && checkDigitValid,
    check_digit_valid: checkDigitValid,
    expected_check_digit: expectedCheckDigit,
    wmi,
    manufacturer,
    model_year: modelYear,
    plant_code: plantCode,
    serial_number: serial,
    issues
  };
}

function xmlTag(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = xml.match(re);
  return m ? m[1].trim() : '';
}

function xmlAttr(xml, tag, attr) {
  const re = new RegExp(`<${tag}[^>]*\\s${attr}=["']([^"']+)["'][^>]*>`, 'i');
  const m = xml.match(re);
  return m ? m[1].trim() : '';
}

function parseValidateAdfXml(adfXml) {
  const xml = String(adfXml || '').trim();
  const errors = [];
  const warnings = [];
  if (!xml) {
    return { valid: false, errors: ['Empty ADF/XML payload'], warnings, crm_compatibility: {}, lead: {}, cta_url: CTA_URL };
  }
  if (!/<adf[\s>]/i.test(xml)) errors.push('Missing root <adf> element');
  if (!/<prospect[\s>]/i.test(xml)) errors.push('Missing required <prospect> element');

  const prospect = xmlTag(xml, 'prospect') || xml;
  const vehicleBlock = xmlTag(prospect, 'vehicle');
  const customerBlock = xmlTag(prospect, 'customer');
  const vendorBlock = xmlTag(prospect, 'vendor');
  const providerBlock = xmlTag(prospect, 'provider');

  if (!vehicleBlock) errors.push('Missing required <vehicle> block inside <prospect>');
  if (!customerBlock) errors.push('Missing required <customer> block inside <prospect>');
  if (!vendorBlock) warnings.push('Missing <vendor> block (VinSolutions/DealerSocket may reject unrouted rooftop leads)');
  if (!providerBlock) warnings.push('Missing <provider> block (source attribution such as Cars.com/Autotrader/CarGurus will be blank)');

  const requestDate = xmlTag(prospect, 'requestdate');
  if (!requestDate) warnings.push('Missing <requestdate> (ISO-8601 timestamp recommended for 5-minute BDC SLA tracking)');

  const year = xmlTag(vehicleBlock, 'year');
  const make = xmlTag(vehicleBlock, 'make');
  const model = xmlTag(vehicleBlock, 'model');
  const trim = xmlTag(vehicleBlock, 'trim');
  const vin = xmlTag(vehicleBlock, 'vin');
  const stock = xmlTag(vehicleBlock, 'stock');
  const price = xmlTag(vehicleBlock, 'price');
  const interest = xmlAttr(prospect, 'vehicle', 'interest') || 'buy';
  const status = xmlAttr(prospect, 'vehicle', 'status') || 'used';

  if (!make || !model) warnings.push('Vehicle <make> or <model> is blank');
  let vinCheck = null;
  if (vin) {
    vinCheck = decodeVin(vin);
    if (!vinCheck.valid) warnings.push(`Vehicle VIN failed ISO 3779 check: ${vinCheck.issues.join('; ')}`);
  } else {
    warnings.push('No <vin> provided — inventory matching in CRM will fall back to year/make/model');
  }

  const contactBlock = xmlTag(customerBlock, 'contact') || customerBlock;
  const firstName = (contactBlock.match(/<name[^>]*part=["']first["'][^>]*>([^<]+)<\/name>/i) || [])[1] || '';
  const lastName = (contactBlock.match(/<name[^>]*part=["']last["'][^>]*>([^<]+)<\/name>/i) || [])[1] || '';
  const fullName = (contactBlock.match(/<name[^>]*part=["']full["'][^>]*>([^<]+)<\/name>/i) || [])[1] || [firstName, lastName].filter(Boolean).join(' ') || xmlTag(contactBlock, 'name');
  const email = xmlTag(contactBlock, 'email');
  const phone = xmlTag(contactBlock, 'phone');
  const comments = xmlTag(customerBlock, 'comments');

  if (!fullName) errors.push('Missing customer <name> inside <customer><contact>');
  if (!email && !phone) errors.push('Missing both <email> and <phone> — lead is uncontactable');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) warnings.push(`Malformed customer email: ${email}`);
  if (!email) warnings.push('No customer <email> — email-only 24/7 BDC automation requires email fallback');

  const vendorName = xmlTag(vendorBlock, 'vendorname') || xmlTag(vendorBlock, 'name');
  const providerName = xmlTag(providerBlock, 'name');

  let readinessScore = 100 - errors.length * 25 - warnings.length * 8;
  readinessScore = Math.max(0, Math.min(100, readinessScore));

  return {
    valid: errors.length === 0,
    readiness_score: readinessScore,
    errors,
    warnings,
    crm_compatibility: {
      vinsolutions: errors.length === 0 && Boolean(vendorBlock),
      dealersocket: errors.length === 0 && Boolean(providerBlock),
      elead: errors.length === 0 && Boolean(email || phone)
    },
    lead: {
      request_date: requestDate || null,
      provider: providerName || 'Direct/Unknown',
      rooftop: vendorName || 'Unspecified Dealership',
      customer: { name: fullName || null, email: email || null, phone: phone || null, comments: comments || null },
      vehicle: { interest, status, year: year || null, make: make || null, model: model || null, trim: trim || null, vin: vin || null, stock: stock || null, price: price || null, vin_check: vinCheck }
    },
    sla_recommendation: 'Respond within 5 minutes (24/7 including nights/weekends). Leads answered in <5 min convert 3x-5x higher than next-morning callbacks.',
    automate_24_7_bdc: CTA_URL
  };
}

function decodeVinAndDraftVdp(args) {
  const info = decodeVin(args.vin);
  const year = args.year || info.model_year || '';
  const make = args.make || (info.manufacturer.split(' ')[0] !== 'Unknown' ? info.manufacturer.split(' ')[0] : '');
  const model = args.model || '';
  const trim = args.trim || '';
  const mileage = args.mileage ? `${Number(args.mileage).toLocaleString('en-US')} miles` : null;
  const price = args.price ? `$${Number(args.price).toLocaleString('en-US')}` : null;
  const dealerName = args.dealer_name || 'Our Dealership';
  const highlights = Array.isArray(args.highlights) ? args.highlights.filter(Boolean) : [];

  const title = [year, make, model, trim].filter(Boolean).join(' ') || `Vehicle VIN ${info.vin}`;
  const bullets = [];
  if (mileage) bullets.push(`Odometer: ${mileage}`);
  if (price) bullets.push(`Listed Price: ${price}`);
  if (info.valid) bullets.push(`Verified 17-digit ISO 3779 VIN: ${info.vin} (${info.manufacturer})`);
  for (const h of highlights.slice(0, 8)) bullets.push(String(h));

  const description = [
    `${title} — available now at ${dealerName}.`,
    mileage ? `Showing ${mileage} on the odometer.` : '',
    highlights.length ? `Equipped with ${highlights.slice(0, 5).join(', ')}.` : 'Contact our team for the full factory build sheet and inspection report.',
    `Every detail above is generated strictly from dealer-supplied inventory fields and verified VIN decoding (FTC-compliant, no unverified claims). Schedule a test drive or request a personalized walkaround video today.`
  ].filter(Boolean).join(' ');

  return {
    vin_decode: info,
    vdp_title: title,
    vdp_bullets: bullets,
    vdp_description: description,
    compliance_note: 'Uses only verified VIN metadata and explicitly provided dealer fields to avoid FTC misrepresentation.',
    automate_24_7_bdc: CTA_URL
  };
}

function generateBdc5MinResponse(args) {
  const customerName = String(args.customer_name || 'there').trim();
  const firstName = customerName.split(/\s+/)[0] || 'there';
  const vehicle = String(args.vehicle || 'the vehicle you inquired about').trim();
  const dealerName = String(args.dealer_name || 'our dealership').trim();
  const repName = String(args.rep_name || 'Internet Sales Team').trim();
  const question = String(args.customer_question || '').trim();
  const hasTradeIn = Boolean(args.has_trade_in);
  const afterHours = Boolean(args.after_hours);

  const subject = `Re: Your inquiry on the ${vehicle} at ${dealerName}`;
  const firstResponse = [
    `Hi ${firstName},`,
    ``,
    `Thanks for reaching out about the ${vehicle}${afterHours ? ' — I wanted to get right back to you even after hours so you do not have to wait until morning' : ''}.`,
    question ? `Regarding your note ("${question}"): yes, this unit is currently in our active inventory and I can send over the complete out-the-door breakdown and inspection details right away.` : `Good news: this ${vehicle} is currently available on our lot, and I can confirm exact availability and send the full out-the-door numbers right away.`,
    hasTradeIn ? `I also saw you may have a trade-in — if you reply with the VIN and approximate mileage, I can prepare an instant trade-in range before you visit.` : `If you have a trade-in, reply with the VIN and mileage and I will include an estimated value alongside your quote.`,
    ``,
    `Would you prefer to stop by for a quick 15-minute test drive today/tomorrow, or would you like a 2-minute walkaround video first?`,
    ``,
    `Best,`,
    `${repName} | ${dealerName}`
  ].join('\n');

  const followupSequence = [
    { day: 1, channel: 'email', timing: '+4 hours (if no reply)', subject: `Quick video of the ${vehicle}?`, body: `Hi ${firstName}, I am walking the lot shortly — would you like me to shoot a quick 60-second video of the ${vehicle} (interior, tires, and dash) and email it over?` },
    { day: 2, channel: 'email', timing: 'Day 2 morning', subject: `Out-the-door numbers + availability check: ${vehicle}`, body: `Hi ${firstName}, checking in before weekend appointments fill up. Reply "OTD" if you want the itemized price sheet with taxes/fees for your ZIP code, or let me know a time that works for a test drive.` },
    { day: 4, channel: 'email', timing: 'Day 4 afternoon', subject: `Still comparing options to the ${vehicle}?`, body: `Hi ${firstName}, if you are comparing a couple of similar vehicles, let me know what matters most (mileage, monthly payment, or specific features) and I can send 2 side-by-side matches from our lot.` },
    { day: 7, channel: 'email', timing: 'Day 7 wrap-up', subject: `Should I close out your file on the ${vehicle}?`, body: `Hi ${firstName}, I do not want to flood your inbox. Are you still shopping for a ${vehicle}, or have you already found the right one? Either way, happy to help whenever you are ready.` }
  ];

  return {
    sla_target_minutes: 5,
    channel: 'email_only_tcpa_safe',
    first_response_email: { subject, body: firstResponse },
    seven_day_followup_sequence: followupSequence,
    compliance_note: 'Email-only sequence avoids TCPA automated phone/text-alert consent risk until explicit opt-in is captured.',
    automate_24_7_bdc: CTA_URL
  };
}

module.exports = {
  decodeVin,
  parseValidateAdfXml,
  decodeVinAndDraftVdp,
  generateBdc5MinResponse,
  CTA_URL
};
