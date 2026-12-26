# Plano — Paleta e Estilo Automotivo (Multcar Pro v1.7.x / Galaxy A56)

- **Data:** 25/12/2026
- **Status:** planejamento (aplicar após teste de campo da v1.7.0 no carro)
- **Base atual:** `v1.7.0` (commit `2802344`)
- **Objetivo:** tirar o visual genérico de “template de IA” (fundo azul-marinho + ciano neon + gradiente roxo/azul) e deixar o app com cara de **instrumento automotivo real**, com melhor leitura tanto à noite quanto sob sol no OLED do Galaxy A56.

---

## 1. Diagnóstico visual da v1.7.0

O que ainda dá aspecto genérico de UI gerada por IA:
- Base azulada (`#060a12` / `#0e1626`) com bordas `#223047`.
- Destaque principal em ciano neon (`#38bdf8`).
- Gradiente roxo/azul nos botões `Parecer IA` (`.btn-quick-ai`) e `Diagnosticar` (`.btn-ai`).
- Excesso de bordas uniformes ao redor de todos os cards/tiles.

---

## 2. Direção de paleta proposta (OEM / painel real)

### Base neutra (grafite / preto OLED)
| Token CSS | Atual (v1.7.0) | Proposto | Uso |
|---|---|---|---|
| `--bg` | `#060a12` | `#09090b` (ou `#000000`) | Fundo principal (OLED) |
| `--surface` | `#0e1626` | `#141417` | Cards e barra inferior |
| `--surface-2` | `#141f35` | `#1c1c21` | Botões secundários / sub-abas |
| `--border` | `#223047` | `#242429` | Divisores discretos |
| `--text` | `#f1f5f9` | `#f4f4f5` | Valores e títulos |
| `--muted` | `#94a3b8` | `#8a8f98` | Rótulos e textos de apoio |

### Cor de destaque (escolher **uma** após o teste no carro)
- **Opção A — Âmbar automotivo (`#f59e0b` / `#e88c24`):** conforto noturno, cara de painel esportivo/clássico. *(Recomendada)*
- **Opção B — Branco + vermelho esportivo (`#e11d48` / `#dc2626`):** sóbrio; vermelho apenas em item ativo, alertas e corte de giro.
- **Opção C — Azul gelo dessaturado (`#7aa2f7` / `#60a5fa`):** aceno discreto à linha GM sem parecer ciano neon.

### Semântica de status (uso restrito)
- **Verde (`#10b981`):** apenas para status OK / conectado / econômico.
- **Amarelo/Âmbar (`#f59e0b`):** atenção / simulação / aquecendo.
- **Vermelho (`#ef4444`):** perigo / falha DTC / corte de giro.

---

## 3. Mudanças de estilo planejadas

1. **Remover gradientes roxo/azul da IA:** substituir `.btn-ai` e `.btn-quick-ai` por botões sólidos sóbrios (superfície grafite com borda clara ou a própria cor de destaque), alinhados ao restante da ferramenta.
2. **Menos “caixinhas com borda”:** suavizar/reduzir bordas em `.card`, `.metric-tile` e `.trip-tile`, priorizando contraste sutil de fundo e espaçamento.
3. **Mostradores (RPM e Velocidade):**
   - Trilha de fundo discreta (`#202126`).
   - Arco ligeiramente mais fino e número principal mais protagonista.
   - RPM em branco/cor de destaque na faixa normal e **vermelho apenas próximo ao corte**.
4. **Legibilidade no carro:** validar contraste dos rótulos `--muted` e tamanho dos valores sob sol e à noite antes de fechar os tons finais.

---

## 4. O que observar no teste de campo de amanhã (v1.7.0)

- [ ] Contraste dos rótulos cinza sob luz solar direta.
- [ ] Conforto visual do brilho/cor do arco de RPM e Velocidade à noite.
- [ ] Ergonomia da barra inferior fixa e posição do toast com gesture bar.
- [ ] Escolha final da cor de destaque (**A: âmbar**, **B: branco + vermelho**, ou **C: azul gelo**).

---

## 5. Escopo de execução futura

- Seguir regra de backup obrigatório (`scratch/backups/`) antes de editar.
- Alterar **apenas CSS/tokens** em `multcar-app/www/index.html` (+ cor dinâmica do RPM se escolhido).
- Não mexer em BLE/AD10, polling, fórmulas OBD2, IDs ou navegação.
- Validar com `node tools/validate_js.js`, sincronizar espelhos (`index.html`, `preview-dashboard.html`, `sw.js`), subir versão e gerar novo APK.
