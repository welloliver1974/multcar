# Plano — Redesign mobile-first do Multcar Pro (Galaxy A56)

- **Data:** 25/12/2026
- **Status:** planejamento (nenhuma alteração de código feita ainda)
- **Versão atual do app:** v1.6.12 (código em `fde8d1b`; plano salvo em `fee236c`, `main` sincronizada com `origin/main`)
- **Versão alvo sugerida:** v1.7.0 (confirmar antes do build)
- **Público deste documento:** qualquer IA/agente ou pessoa que for executar o trabalho

---

## 1. Contexto e decisão do usuário

- O app **Multcar Pro** roda em um único HTML (`multcar-app/www/index.html`) e conecta via BLE ao dongle **XTOOL AD10** para ler a ECU Delphi GM do **Chevrolet Prisma 1.4 SPE/4 Flex**.
- O usuário **já testou no carro usando o celular Samsung Galaxy A56 e funcionou**.
- A ideia de usar a central multimídia do carro (K2401) / Android Auto **foi abandonada**: exigiria o celular sempre via cabo, e o usuário não quer.
- **Decisão:** o app será usado **standalone no celular**, com o Galaxy A56 como tela principal, conectando direto no AD10 por Bluetooth. Sem Android Auto, sem K2401, sem projeção por cabo.

---

## 2. Objetivo

Redesenhar a interface do app para uso **mobile-first no celular**, priorizando retrato (portrait) em telas de ~360–412 CSS px do A56, mantendo intacto o núcleo funcional que já foi validado no carro:

- Conexão BLE e protocolo AD10 (não mexer na lógica de polling/reconexão/PIDs sem necessidade).
- PIDs ao vivo, consumo/viagem, VIN, DTC/ISO-TP, modo ELM327, Mecânico IA.
- Acessibilidade, legibilidade e toque de celular, reduzindo ruído visual e densidade.

**Não-objetivos:**
- Integração com K2401, Android Auto ou CarPlay.
- Alterar fórmulas OBD2, protocolo BLE ou lógica de reconexão validada.
- Backend/servidor ou novas fontes de dados.
- Reescrever o app em framework (continua HTML/CSS/JS único).

---

## 3. Estado atual relevante

### Arquivos-fonte e espelhos
| Arquivo | Papel |
|---|---|
| `multcar-app/www/index.html` | **Fonte de verdade** (HTML + CSS + JS inline, 3978 linhas, ~168 KB) |
| `index.html` | Espelho idêntico de `multcar-app/www/index.html` |
| `preview-dashboard.html` | Espelho idêntico de `multcar-app/www/index.html` |
| `multcar-app/preview-dashboard.html` | Cópia antiga e dessincronizada (~48 KB); não faz parte dos espelhos ativos |
| `multcar-app/www/sw.js` | Service Worker (cache PWA, atualmente `multcar-pro-v1.6.12`) |
| `sw.js` | Espelho de `multcar-app/www/sw.js` |
| `multcar-app/android/app/build.gradle` | Versão do APK Android (atualmente `versionCode 9` / `versionName "1.2.6"`) |
| `ESTADO_MASTER_IA.md` | Registro do estado do projeto; adicionar nova seção ao final |
| `tools/validate_js.js` | Valida sintaxe do `<script>` inline |
| `Multcar_Pro_v<versão>.apk` | APK debug gerado (ignorado pelo git) |

### Comandos do projeto
```powershell
# Validar sintaxe do JS inline
node tools\validate_js.js

# Sincronizar espelhos (sempre após validar e finalizar edição)
Copy-Item 'multcar-app\www\index.html' 'index.html' -Force
Copy-Item 'multcar-app\www\index.html' 'preview-dashboard.html' -Force
Copy-Item 'multcar-app\www\sw.js' 'sw.js' -Force

# Build do APK
cd multcar-app
npx cap copy android
cd android
.\gradlew.bat assembleDebug --no-daemon

# Copiar APK para a raiz com nome versionado
Copy-Item 'multcar-app\android\app\build\outputs\apk\debug\app-debug.apk' 'Multcar_Pro_v1.7.0.apk' -Force
```

- Android SDK em `C:\Users\welld\AppData\Local\Android\Sdk`, Java 11, Gradle 8.14.3.
- `git remote`: `https://github.com/welloliver1974/multcar.git` (branch `main`).
- Encoding: **UTF-8 sem BOM**, preservar acentos/emoji. Arquivos atuais usam LF.
- O aviso `credential-manager-core` do git é inofensivo; push funciona.

### Diagnóstico da interface atual (base para o redesign)
- **9 abas** numa barra com rolagem horizontal: `📊 Painel`, `🤖 Mecânico IA`, `⏱️ 0 a 100`, `🔋 Bateria`, `⛽ Consumo`, `🔬 Sonda`, `🛠️ Falhas DTC`, `📋 Veículo`, `📈 Dados`.
- **168 emojis** no HTML, **107 atributos `style` inline**, **51 `font-size` inline**, **30 `stat-card`** e **12 `card`**.
- **31 de 86 declarações de `font-size` são < 12 px** (várias `0.62–0.68rem`, ~10 px), muitas em maiúsculas.
- CSS tem `@media (orientation: landscape) and (min-width: 540px/900px)` com layout pensado para a central 1024×600.
- Barra de telemetria (`telemetryBar`) e cabeçalho acumulam status, modo OBD, TX, RX, RX Hex, versão, conectar/instalar → denso em tela estreita.
- Modo simulação (`isSimulating`) usa a mesma UI dos dados reais, com indicação discreta apenas no topo.
- Acessibilidade fraca: texto pequeno, alvos de toque pequenos, `onclick` em `div`, animações piscantes sem `prefers-reduced-motion`.
- Pontos positivos que devem ser preservados: tema escuro, semântica de cores (verde/amarelo/vermelho), gauges de RPM/velocidade, shift-light, cards honestos (“—”, “Aguardando ECU”).

---

## 4. REGRA OBRIGATÓRIA DE BACKUP (antes de qualquer alteração)

**Nenhuma IA/agente pode editar, sobrescrever, apagar, gerar build novo ou rodar comando que modifique arquivos do projeto sem antes criar um backup timestampado e verificar os hashes.**

### Procedimento padrão (obrigatório antes de cada fase/sessão de edição)

1. Criar uma pasta nova (nunca reaproveitar backup anterior):
   `scratch\backups\YYYYMMDD-HHMMSS-pre-<fase-ou-motivo>\`
   (`scratch/` já está no `.gitignore`, então o backup fica local e não polui o git.)
2. Copiar para dentro dela, preservando a estrutura de pastas, **todos os arquivos que serão alterados** — na dúvida, copiar o conjunto-base inteiro:
   - `multcar-app\www\index.html`
   - `index.html`
   - `preview-dashboard.html`
   - `multcar-app\www\sw.js`
   - `sw.js`
   - `ESTADO_MASTER_IA.md`
   - `.gitignore` (se for alterado)
   - APK atual (`Multcar_Pro_v1.6.12.apk` ou versão vigente)
   - qualquer outro arquivo que a tarefa for tocar (ex.: `tools/validate_js.js`)
3. Gerar `hashes.txt` com SHA-256 dos arquivos originais e dos backups e conferir que batem.
4. Gravar `backup-info.txt` na pasta com: data/hora, motivo/fase, `git rev-parse HEAD`, `git status --short`, lista de arquivos e hashes.
5. Opcional recomendado: criar branch local de segurança no commit atual antes de começar:
   `git branch backup/pre-redesign-v1.6.12 fde8d1b`
   (não altera arquivos; não faz push sem o usuário pedir).
6. **Nunca apagar backups antigos.** Se precisar editar novamente em outra fase, criar novo backup timestampado.

### Script PowerShell de backup (usar como modelo)
```powershell
$ts  = Get-Date -Format 'yyyyMMdd-HHmmss'
$motivo = 'pre-fase1'   # trocar pelo motivo/fase
$dst = "scratch\backups\$ts-$motivo"
New-Item -ItemType Directory -Force -Path $dst | Out-Null

$arquivos = @(
  'multcar-app\www\index.html',
  'index.html',
  'preview-dashboard.html',
  'multcar-app\www\sw.js',
  'sw.js',
  'ESTADO_MASTER_IA.md'
)
if (Test-Path 'Multcar_Pro_v1.6.12.apk') { $arquivos += 'Multcar_Pro_v1.6.12.apk' }

foreach ($f in $arquivos) {
  if (Test-Path $f) {
    $destino = Join-Path $dst $f
    New-Item -ItemType Directory -Force -Path (Split-Path $destino) | Out-Null
    Copy-Item $f $destino -Force
  }
}

"data: $(Get-Date -Format o)" | Out-File "$dst\backup-info.txt" -Encoding utf8
"motivo: $motivo"            | Out-File "$dst\backup-info.txt" -Append -Encoding utf8
"git HEAD: $(git rev-parse HEAD)" | Out-File "$dst\backup-info.txt" -Append -Encoding utf8
"git status:"                | Out-File "$dst\backup-info.txt" -Append -Encoding utf8
git status --short           | Out-File "$dst\backup-info.txt" -Append -Encoding utf8
Get-FileHash $arquivos -Algorithm SHA256 | Out-File "$dst\hashes.txt" -Encoding utf8
Get-Content "$dst\hashes.txt"
```

### Restauração de emergência
```powershell
# exemplo: restaurar o HTML principal do backup <pasta>
Copy-Item 'scratch\backups\<pasta>\multcar-app\www\index.html' 'multcar-app\www\index.html' -Force
# restaurar todos:
Copy-Item 'scratch\backups\<pasta>\*' '.' -Recurse -Force
```
Ou, se tudo foi commitado, usar `git revert` / `git checkout <commit> -- <arquivo>`.

---

## 5. Direção de design (mobile-first A56)

### Premissas
- **Retrato é prioridade** (celular no suporte em pé). Paisagem deve continuar funcional, mas sem CSS dedicado a 1024×600 nem à central.
- Tema escuro mantido, porém mais limpo: menos bordas coloridas, brilhos e gradientes; foco em contraste e leitura rápida.
- **Sem emojis estruturais** em navegação/cards (no máximo ícones SVG inline simples ou texto); textos técnicos em PT-BR com sub-rótulo explicativo quando necessário.
- Números ao vivo com `font-variant-numeric: tabular-nums`.
- Alvos de toque mínimos ~44 px; rótulos >= 12–13 px; valores principais >= 28–32 px.
- Faixa/estado visual inconfundível para **AO VIVO / DESCONECTADO / SIMULANDO**.

### Navegação proposta (5 destinos na barra inferior fixa)
1. **Painel** — telemetria ao vivo (RPM, velocidade, temperatura, tensão, MAP, LTFT, carga, shift-light, consumo instantâneo, atalho de parecer IA).
2. **Diagnóstico** — Falhas DTC + Dados estendidos (PIDs) + Sonda Lambda.
3. **Desempenho** — 0 a 100 km/h + Bateria/Teste de Partida.
4. **Viagem** — Computador de bordo/consumo acumulado.
5. **Mais** — Identificação/Veículo (VIN), Mecânico IA, configurações de IA, diagnóstico BLE/logs.

> Mapeamento sujeito a ajuste fino na Fase 1; a barra inferior deve ter no máximo 5 itens e nunca exigir rolagem horizontal escondida. Se algo não couber em “Mais”, usar sub-abas segmentadas dentro da seção.

### Painel principal (prioridade máxima)
- Topo enxuto: status de conexão + modo OBD + botão conectar; dados técnicos (`TX/RX/RX Hex`, `telemetryBar`) recolhidos em um bloco expansível “Diagnóstico BLE”, acessível tocando no status.
- Dois mostradores grandes (RPM e velocidade) em destaque; temperatura e tensão em tiles logo abaixo; depois MAP, LTFT, carga e borboleta.
- Shift-light compacta e alerta crítico claro.
- Faixa “MODO SIMULAÇÃO” visível quando `isSimulating` estiver ativo.
- Botão rápido de “Parecer IA” mantido, com área de toque adequada.

### Consistência visual
- Definir tokens CSS (`--bg`, `--surface`, `--surface-2`, `--border`, `--accent`, `--ok`, `--warn`, `--danger`, `--text`, `--muted`, espaçamentos internos, raio, sombra).
- Reduzir `style="..."` inline para classes; remover fontes < 12 px; padronizar `.card`, `.stat-card`, `.metric-tile`, botões e inputs.
- Estados vazios/aguardando: texto curto e ícone discreto, sem sensação de app quebrado.
- `@media (prefers-reduced-motion: reduce)` desligando blink/pulse.

---

## 6. Fases de execução

Para **cada fase**: criar backup timestampado (Seção 4) antes de editar; editar `multcar-app/www/index.html`; rodar `node tools/validate_js.js`; sincronizar espelhos; testar; registrar no `ESTADO_MASTER_IA.md`; não avançar com erro de sintaxe.

### Fase 0 — Baseline e segurança
- [ ] Criar backup completo da v1.6.12 (script da Seção 4) e branch local de backup.
- [ ] Conferir `git status` limpo e hashes.
- [ ] Registrar inventário de IDs/estilos atuais (script de auditoria de `getElementById` x `id="..."`; ids ausentes conhecidos: `aiDataFw`, `aiDataBps`, `telemetryChannels` — são opcionais/guardados, não quebrar).
- **Saída:** pasta de backup + baseline documentado.

### Fase 1 — Fundação visual e navegação (A56 retrato)
- [ ] Criar/ajustar tokens CSS e tipografia base (mínimos de fonte, `tabular-nums`, spacing).
- [ ] Substituir a barra horizontal de 9 abas por **barra inferior fixa** com os 5 destinos + sub-abas/segmentos internos para as telas secundárias; manter todos os IDs de conteúdo e adaptar o listener atual de `.tab-btn` (hoje não existe uma função `switchTab` separada).
- [ ] Reposicionar `.toast-popup` acima da barra inferior fixa (considerando `env(safe-area-inset-bottom)`) para não cobrir a navegação (hoje usa `bottom: 24px`).
- [ ] Ajustar `<main>` para rolagem vertical, safe areas (notch/gesture bar), altura correta no celular e `padding-bottom` para a barra inferior.
- [ ] Ajustar cabeçalho para caber em 360 px sem quebrar; versão/badge discreta.
- [ ] Manter paisagem funcional (sem otimizar para K2401).
- **Validação:** abrir localmente, percorrer todas as telas, checar console, IDs e `validate_js.js`.

### Fase 2 — Painel principal phone-first
- [ ] Reorganizar `tabDashboard`: gauges grandes em retrato, grid de métricas em 2 colunas, shift-light, alerta.
- [ ] Colapsar `telemetryBar` em status enxuto; detalhes técnicos em painel expansível/tela “Mais”. Decidir conscientemente se `#btnToggleObdMode` (AD10 Nativo / ELM327) fica dentro desse painel expansível (menos toque acidental, porém menos visível).
- [ ] Incluir faixa visual de **MODO SIMULAÇÃO** e estado **DESCONECTADO** claro.
- [ ] Revisar textos/labels (remover duplicações como “Vácuo MAP / Pressão Admissão” se ficar redundante) e reduzir emojis.
- [ ] Remover `style` inline crítico dos elementos do painel, substituindo por classes.
- **Validação:** conferir que todos os IDs usados por `handleObdPidResponse`, `updateTripAndThrottle`, `setTemperature`, `setVoltage`, `handlePerformanceTimer` etc. continuam existindo e atualizando.

### Fase 3 — Telas secundárias
- [ ] **Diagnóstico:** reformular DTC (lista, varrer/apagar), Dados estendidos (grid de PIDs sem poluição, rolagem confortável) e Sonda Lambda (canvas responsivo).
- [ ] **Desempenho:** 0–100 e Bateria/Partida com cards legíveis, estados honestos (“—”, “aguardando ECU”) e botões grandes.
- [ ] **Viagem:** computador de bordo (consumo instantâneo/médio, distância, custo, combustível) legível e com disclaimer de estimativa Speed-Density visível.
- [ ] **Mais:** Veículo/VIN, Mecânico IA + configurações de provedor, diagnóstico BLE/logs com botões copiar/salvar.
- [ ] Padronizar inputs, selects, toasts, modais e botões em todas as telas.
- **Validação:** percorrer todas as funções existentes; nenhum `id` perdido.

### Fase 4 — Acessibilidade e limpeza
- [ ] Auditoria de fontes < 12 px (meta: zero em texto informativo; exceções justificadas apenas em micro-rótulos).
- [ ] Alvos de toque >= 44 px em botões/abas/ícones; `aria-label`/`role` onde necessário; `div` clicável vira `button` ou recebe teclado.
- [ ] `prefers-reduced-motion`; contraste revisado; foco visível.
- [ ] Limpeza de estilos inline e emojis redundantes; remover CSS morto de K2401/landscape antigo se não for mais usado.
- **Validação:** `validate_js.js`, inspeção visual em 360×800, 393×852 (A56 aproximado) e 412×915; conferir landscape simples.

### Fase 5 — Build, documentação e entrega
- [ ] Atualizar versão no badge/`showBleDiagnosticInfo` para v1.7.0, bump do cache do Service Worker (`multcar-pro-v1.7.0`) nos dois `sw.js` **e** atualizar `versionCode` / `versionName` em `multcar-app/android/app/build.gradle` (hoje em `9` / `"1.2.6"`).
- [ ] Atualizar `ESTADO_MASTER_IA.md` com nova seção (decisão phone-only, mudanças de UI, backup, APK, pendências).
- [ ] Rodar `node tools/validate_js.js`; sincronizar `index.html`, `preview-dashboard.html` e `sw.js`; confirmar hashes idênticos.
- [ ] Build Gradle; copiar APK para `E:\Apps\Multcar\Multcar_Pro_v1.7.0.apk`; confirmar tamanho/arquivo.
- [ ] Teste manual no A56: instalar APK, abrir, conectar ao AD10 no carro, validar telemetria, navegação, simulação, DTC, VIN, troca de modo e desconexão manual.
- [ ] Commit local; push para `origin/main` conforme instrução do usuário (ele já pediu para salvar no GitHub; confirmar antes se não houver pedido explícito na sessão).
- [ ] Relatório final em PT-BR, honesto: o que foi validado por sintaxe/build, o que só o teste de campo no carro confirma.

---

## 7. Critérios de aceitação

- App abre bem no A56 em retrato, sem corte/overflow horizontal e sem rolagem horizontal na navegação principal.
- Todas as 9 telas/funções continuam acessíveis pela nova navegação e funcionando.
- Nenhum ID usado por JS foi removido sem atualização correspondente; `getElementById` literais sem `id` continuam apenas os opcionais conhecidos/guardados.
- `node tools/validate_js.js` retorna OK.
- Espelhos byte-a-byte iguais aos arquivos-fonte.
- Nenhum texto informativo principal abaixo de 12 px; botões com toque confortável; estados de simulação/desconexão visíveis.
- Núcleo BLE/AD10/polling/reconexão preservado; teste no carro com A56 continua funcionando.
- APK v1.7.0 gerado; `ESTADO_MASTER_IA.md` atualizado; commit/push conforme combinado.
- Backups timestampados existem para todas as fases e não foram apagados.

---

## 8. Riscos e cuidados

- **Não quebrar IDs/JS:** o HTML tem dezenas de `getElementById` e handlers inline; ao renomear estrutura, manter IDs ou atualizar JS + validar. Rodar auditoria de IDs a cada fase.
- **Regressão no protocolo:** evitar tocar em `sendCanFrame`, `pollStep`, `handleAd10CanFrame`, reconexão e parser ISO-TP; se tocar, fazer backup e teste isolado (parser já tem teste local com VIN/DTCs do log oficial).
- **Simulação vs. real:** nunca deixar dados simulados parecerem reais; faixa de simulação obrigatória.
- **Service Worker:** sempre subir `CACHE_NAME` a cada mudança de assets, senão PWA pode servir versão antiga.
- **Encoding:** preservar UTF-8 sem BOM; usar `[IO.File]::ReadAllText/WriteAllText` com `UTF8Encoding($false)` se editar via PowerShell para não corromper acentos/emoji.
- **Backups:** nunca editar sem backup prévio; nunca apagar backups; se perder contexto, consultar `scratch/backups/`.
- **Teste de campo:** sintaxe/build não substituem teste no carro; relatar limitações com honestidade.

---

## 9. Pontos a confirmar com o usuário antes de começar a Fase 1

1. Confirmar que o uso principal será **retrato (celular em pé no suporte)**; paisagem fica apenas como suporte básico.
2. Confirmar a versão alvo (`v1.7.0`) e a divisão/agrupamento das abas na barra inferior (proposta na Seção 5).
3. Confirmar se o push para o GitHub deve continuar sendo feito ao fim de cada fase validada ou só no final.
4. Confirmar se o **Mecânico IA** pode ficar em **Mais** (com o atalho “Parecer IA” no Painel) ou se prefere acesso mais direto na navegação principal, e se o alternador **AD10 Nativo / ELM327** (`#btnToggleObdMode`) deve ficar recolhido dentro de “Diagnóstico BLE”.
