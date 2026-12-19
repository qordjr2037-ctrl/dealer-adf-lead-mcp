# Automotive Dealer ADF/XML Lead & BDC Response MCP (`dealer-adf-lead-mcp`)

[![Glama MCP Server](https://glama.ai/mcp/servers/@qordjr2037-ctrl/dealer-adf-lead-mcp/badges/score.svg)](https://glama.ai/mcp/servers/@qordjr2037-ctrl/dealer-adf-lead-mcp)

> **Validate dealership ADF/XML leads & ISO 3779 VINs free in your browser (5 seconds, no login, VinSolutions / CDK / Elead alternative):**
> **[Open Free Dealer ADF/XML & BDC Response Checker →](https://qordjr2037-ctrl.github.io/dealer-adf-lead-mcp/?utm_source=gh-readme&utm_medium=dealer-adf-lead-mcp)** · Includes 1-click 5-second automated BDC audit delivery.

Free **car dealership ADF/XML 1.0 lead parser, VIN checksum validator, and 5-minute BDC response auditor** — offline browser tool & Model Context Protocol (MCP) server for dealership BDC teams and CRM integrators:

1. **`parse_validate_adf_xml`** — Validate Auto-Lead Data Format (ADF 1.0 XML) leads from Cars.com, Autotrader, CarGurus, and dealer websites for VinSolutions, DealerSocket, and Elead CRM ingestion. Checks required XML nodes, ISO 3779 VIN check-digit, contactability, and 5-minute BDC SLA risk.
2. **`decode_vin_and_draft_vdp`** — Offline ISO 3779 17-character VIN check-digit validator, WMI manufacturer & model-year decoder, and FTC-compliant VDP vehicle description generator.
3. **`generate_bdc_5min_response`** — Generate a TCPA-safe email-only 5-minute first response (including after-hours/weekend leads) and 7-day dealership BDC follow-up sequence.

## Free Browser Tool (No Login Required)

Try the live ADF/XML Validator, VIN Decoder & 5-Min BDC Response Generator in your browser:
**https://qordjr2037-ctrl.github.io/dealer-adf-lead-mcp/**

## Quick Start (MCP stdio)

```json
{
  "mcpServers": {
    "dealer-adf-lead-mcp": {
      "command": "node",
      "args": ["bin/dealer-adf-lead-mcp.js"]
    }
  }
}
```

Run self-test:
```bash
node bin/dealer-adf-lead-mcp.js --self-test
```

## 24/7 Automated Dealership AI BDC (5-Min Response + CRM ADF Sync)

Want 24/7 automated 5-minute responses, follow-ups, and test-drive booking directly from your dealership ADF/XML lead inbox and webchat?
→ **[DealerBDC — Start Free Pilot](https://4eok.185.8.106.224.sslip.io/h/N111?utm_source=github&utm_medium=readme&utm_campaign=dealer-adf-lead-mcp)**

## License

MIT
