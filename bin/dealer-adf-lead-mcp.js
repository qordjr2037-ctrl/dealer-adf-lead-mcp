#!/usr/bin/env node
'use strict';

const readline = require('readline');
const {
  parseValidateAdfXml,
  decodeVinAndDraftVdp,
  generateBdc5MinResponse
} = require('../src/adf');

const SERVER_INFO = {
  name: 'dealer-adf-lead-mcp',
  version: '1.0.0'
};

const TOOLS = [
  {
    name: 'parse_validate_adf_xml',
    description: 'Parse and validate an Auto-Lead Data Format (ADF 1.0 XML) automotive dealership lead for VinSolutions, DealerSocket, and Elead CRM ingestion; checks required nodes, ISO 3779 VIN validity, contact channels, and 5-minute BDC SLA risk.',
    inputSchema: {
      type: 'object',
      properties: {
        adf_xml: { type: 'string', description: 'Raw ADF 1.0 XML lead payload from Cars.com, Autotrader, CarGurus, or dealer website.' }
      },
      required: ['adf_xml']
    }
  },
  {
    name: 'decode_vin_and_draft_vdp',
    description: 'Validate a 17-character VIN offline using the ISO 3779 check-digit algorithm, decode WMI manufacturer and model year, and generate an FTC-compliant dealership VDP vehicle description.',
    inputSchema: {
      type: 'object',
      properties: {
        vin: { type: 'string', description: '17-character Vehicle Identification Number (VIN).' },
        year: { type: 'number', description: 'Optional model year override.' },
        make: { type: 'string', description: 'Vehicle make (e.g., Toyota).' },
        model: { type: 'string', description: 'Vehicle model (e.g., Camry).' },
        trim: { type: 'string', description: 'Vehicle trim (e.g., XSE AWD).' },
        mileage: { type: 'number', description: 'Odometer reading in miles.' },
        price: { type: 'number', description: 'Listed retail price in USD.' },
        dealer_name: { type: 'string', description: 'Dealership rooftop name.' },
        highlights: { type: 'array', items: { type: 'string' }, description: 'Verified vehicle options/highlights.' }
      },
      required: ['vin']
    }
  },
  {
    name: 'generate_bdc_5min_response',
    description: 'Generate a TCPA-safe email-only 5-minute first response and 7-day dealership BDC follow-up sequence with test-drive CTA and trade-in qualification.',
    inputSchema: {
      type: 'object',
      properties: {
        customer_name: { type: 'string', description: 'Lead full or first name.' },
        vehicle: { type: 'string', description: 'Vehicle of interest (e.g., 2023 Toyota Camry XSE).' },
        dealer_name: { type: 'string', description: 'Dealership rooftop name.' },
        rep_name: { type: 'string', description: 'BDC rep or team signature name.' },
        customer_question: { type: 'string', description: 'Lead comments or specific question.' },
        has_trade_in: { type: 'boolean', description: 'Whether the lead mentioned a trade-in vehicle.' },
        after_hours: { type: 'boolean', description: 'Whether the lead arrived nights/weekends.' }
      },
      required: ['vehicle']
    }
  }
];

function handleToolCall(name, args) {
  const a = args || {};
  if (name === 'parse_validate_adf_xml') return parseValidateAdfXml(a.adf_xml);
  if (name === 'decode_vin_and_draft_vdp') return decodeVinAndDraftVdp(a);
  if (name === 'generate_bdc_5min_response') return generateBdc5MinResponse(a);
  throw new Error(`Unknown tool: ${name}`);
}

if (process.argv.includes('--self-test')) {
  const sampleAdf = `<?xml version="1.0" encoding="UTF-8"?>
<adf>
  <prospect>
    <requestdate>2026-12-19T21:14:00-05:00</requestdate>
    <vehicle interest="buy" status="used">
      <year>2023</year><make>Toyota</make><model>Camry</model><trim>XSE</trim>
      <vin>1HGCM82633A004352</vin><stock>U23419</stock><price>28950</price>
    </vehicle>
    <customer>
      <contact>
        <name part="first">Jordan</name><name part="last">Miller</name>
        <email>jordan.miller@example.com</email><phone>555-234-5678</phone>
      </contact>
      <comments>Is this still available? I have a 2019 Civic trade-in.</comments>
    </customer>
    <vendor><vendorname>Metro Auto Group</vendorname></vendor>
    <provider><name>Cars.com</name></provider>
  </prospect>
</adf>`;
  const r1 = parseValidateAdfXml(sampleAdf);
  const r2 = decodeVinAndDraftVdp({ vin: '1HGCM82633A004352', make: 'Honda', model: 'Accord', mileage: 41200, price: 21500, dealer_name: 'Metro Auto Group', highlights: ['One Owner', 'Backup Camera', 'Apple CarPlay'] });
  const r3 = generateBdc5MinResponse({ customer_name: 'Jordan Miller', vehicle: '2023 Toyota Camry XSE', dealer_name: 'Metro Auto Group', customer_question: 'Is this still available?', has_trade_in: true, after_hours: true });
  if (!r1.valid || r1.readiness_score < 90) { console.error('FAIL r1', r1); process.exit(1); }
  if (!r2.vin_decode.valid || !r2.vdp_description.includes('Metro Auto Group')) { console.error('FAIL r2', r2); process.exit(1); }
  if (!r3.first_response_email.body.includes('Jordan') || r3.seven_day_followup_sequence.length !== 4) { console.error('FAIL r3', r3); process.exit(1); }
  console.log('SELF-TEST OK', JSON.stringify({ adf_score: r1.readiness_score, vin_valid: r2.vin_decode.valid, followups: r3.seven_day_followup_sequence.length }));
  process.exit(0);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try { req = JSON.parse(trimmed); } catch { return; }
  const id = req.id;
  const reply = (result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
  const fail = (code, message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');

  if (req.method === 'initialize') {
    return reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: SERVER_INFO });
  }
  if (req.method === 'notifications/initialized') return;
  if (req.method === 'tools/list') {
    return reply({ tools: TOOLS });
  }
  if (req.method === 'tools/call') {
    try {
      const out = handleToolCall(req.params && req.params.name, req.params && req.params.arguments);
      return reply({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] });
    } catch (e) {
      return fail(-32602, e.message || String(e));
    }
  }
  if (id !== undefined) fail(-32601, `Method not found: ${req.method}`);
});
