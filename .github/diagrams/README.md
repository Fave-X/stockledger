# Diagrams

Mermaid sources for StockLedger Confidential's architecture and zero-leak execution flow.

- `architecture.mmd` — Two-half system map (public pool census + Chain 97 Zama FHE vault)
- `flow.mmd` — Multi-step execution, blind public trace, and 3-wallet auditor rotation sequence
- `mermaid-light.json` / `mermaid-dark.json` — Theme files matching StockLedger's brand tokens

## Render recipe (optional PNG export)

```bash
npx --yes @mermaid-js/mermaid-cli -i .github/diagrams/architecture.mmd -o .github/assets/architecture-light.png -c .github/diagrams/mermaid-light.json -b '#F7F8FA' -s 2
npx --yes @mermaid-js/mermaid-cli -i .github/diagrams/architecture.mmd -o .github/assets/architecture-dark.png -c .github/diagrams/mermaid-dark.json -b '#0B1324' -s 2
npx --yes @mermaid-js/mermaid-cli -i .github/diagrams/flow.mmd -o .github/assets/flow-light.png -c .github/diagrams/mermaid-light.json -b '#F7F8FA' -s 2
npx --yes @mermaid-js/mermaid-cli -i .github/diagrams/flow.mmd -o .github/assets/flow-dark.png -c .github/diagrams/mermaid-dark.json -b '#0B1324' -s 2
```
