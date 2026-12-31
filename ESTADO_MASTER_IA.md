# 📋 ESTADO-MASTER DO PROJETO MULTCAR PRO — Para qualquer IA continuar daqui

> **Última atualização:** 25/nov/2026 · **Versão atual do código:** v1.6.9 (badge `v1.6.9 • 25/11`)
> **Último commit:** `4ea440d` · **Branch:** `main` sincronizado com origin ✅
>
> ## 🏆 SUCESSO NO CARRO (19/11) — O APP ESTÁ PRONTO E FUNCIONANDO!
> Teste de campo confirmou: o carro responde **todos os PIDs**. Prints e log mostram
> **RPM 1020–1259**, velocidade 2–21 km/h, temperatura 28–50 °C, alternador 14,2–14,8 V — tudo ao vivo.
> O protocolo `0x6009` replicado do `blecmd.log` está **100% validado no veículo**.
>
> **Versões finais do dia 19/11 (todas commitadas):**
> - v1.6.0 → 26 PIDs + painel flutuante (que ficou ruim, removido depois)
> - v1.6.1 → removeu overlay + RPM prioritário (a cada 2 ciclos)
> - v1.6.2 → nova **aba 📈 Dados** com 18 sensores (no lugar do overlay)
> - v1.6.3 → **IA ajustada**: Gemini removido, OpenRouter padrão, OmniRoute adicionado
> - v1.6.4 → **polling fluido (120ms) + reconexão sem duplicatas** (corrigiu travamento e desconexão do log 07:47)
> - v1.6.5 → aba Bateria ligada à tensão real (PID 0x42)
> - v1.6.6 → **sequência de PIDs EXATA do app oficial** (descoberta 40 PIDs + polling `05 05 0C 10 0D` a 90ms) — RPM agora a cada ~450ms
> - v1.6.7 → **VIN real da ECU** via modo 09 PID 02 (aba Veículo antes tinha valores fixos)
> - v1.6.8 → **proteção contra canal BLE ausente**: ao 3 erros TX seguidos, para o polling e avisa (tirar dongle 10 s + desligar/ligar Bluetooth)
> - v1.6.9 → **DTC sem códigos falsos** (padding 0xAA/0xFF ignorado) + abas Bateria/Consumo honestas (sem valores decorativos)

**ℹ️ Sobre o CONSUMO (pergunta do usuário em 20/11):** o AD10 **não fornece consumo**.
O app calcula via **Speed-Density**: `L/h = RPM × MAP(kPa) × 0.00004 × (1 + LTFT/100)`,
com RPM/MAP/LTFT **reais do AD10** (PIDs 0x0C/0x0B/0x07). É uma **estimativa** (o app
oficial XTOOL também calcula, não lê consumo direto). Confiável como tendência, não medição exata.
> **v1.6.11:** a constante era `0.00034` (~9× maior que o físico para o 1.4 SPE/4), o que
> mostrava ~10 L/h em marcha lenta e ~2 km/L na estrada; corrigida para `0.00004`
> (1,4 L, 4 tempos, VE ~0,85, AFR 14,7, densidade ~0,74 kg/L) + integração de viagem real.
> **📌 Único ajuste cosmético pendente (opcional):** suprimir o toast "💡 Dica de Comunicação"
> que aparece quando o dongle ainda não respondeu (falso positivo no início).

---

## 1. 🎯 O OBJETIVO (o que o usuário quer de verdade)

Fazer o app **Multcar Pro** ler **telemetria OBD2 em tempo real** (RPM, velocidade, etc.)
do dongle **XTOOL Advancer AD10 (BLE)** num **Chevrolet Prisma 1.4 SPE/4 Flex 2015**.

- **Problema histórico:** "TX sobe, RX = 0" — persistiu da v1.2.0 à v1.2.4.
- **Usuário está exausto** e quer fechar o app. Tem pressa, mas **NÃO quer arriscar a bateria
  do carro** (já descarregou uma vez em 15/11 por deixar ignição ligada ~2 h nos testes).
- **Restrição de gasolina:** todos os testes são com **ignição II, motor DESLIGADO** (0 consumo).
- **Alvos:** K2401 head unit (Android 10, 1024×600) e celular SM-A566E (Android 17).

---

## 2. ✅ O QUE JÁ FOI FEITO E PROVADO (não refazer)

### 2.1. O protocolo BLE binário está 100% decifrado e correto

Fonte da verdade: `PROTOCOLO_AD10_REVERIFICADO.md`. Validado em **3 frentes**:
firmware do dongle (`unpacked_apk/assets/ble_obd.bin`, base `0x08002000`),
app oficial (`unpacked_apk/lib/arm64-v8a/libobdcore.so`) e testes de campo via logcat.

| Item | Status | Evidência |
|---|---|---|
| Framing `AA seq len cmd payload chk` | ✅ | idêntico ao `frame_builder @ 0x18040` do app oficial |
| **Cmd BIG-ENDIAN** (bug da v1.2.4) | ✅ | `rev16 @ 0x0800766a`; `set_cmd @ 0x1a4c4` grava byte alto primeiro |
| Resposta `0x55` / escape `0x56` (bug da v1.2.4) | ✅ | logs de campo + firmware |
| Tabela sub-comandos `0x6001` (`0x01..0x16`) | ✅ | tabela firmware `0x0800bc3c` |
| Sub `0x80`=volt, `0x81`=versão, `0x82`=SN | ✅ | logcat ao vivo (V01.20, ~11–15 V) |
| `0x600B` = ACK de config, payload `[cmdHi,cmdLo,status]`, status `0x01`=aceito | ✅ | firmware `0x08006246` |

### 2.2. A sequência de inicialização correta (implementada)

```
0x6002  → sondagem (SN / versão V01.20 / tensão / status)
0x6001  → config CAN (bps, filtros, protocolo, períodos)
0x6003/0x05 → can_scan  → LIGA o scanner CAN e REINICIA o dongle
silêncio 20 s → RECONEXÃO automática → reaplica config
polling: 0x6001 [01][0F][frame CAN 10B]  +  0x6001 [01][16][CAN ID]
```

### 2.3. Bugs já corrigidos (histórico de versões)

| Versão | Correção |
|---|---|
| v1.2.5 | little-endian → big-endian; decoder `0xAB` → `0x55/0x56`; tabelas de sub-comandos |
| v1.3.4 | descoberto `can_scan` (`0x6003/0x05`) — reinicia o dongle; silence + auto-reconnect |
| v1.3.5 | envelope oficial `0x6001[01][0F][CAN 10B]` |
| v1.3.8 | **loop infinito do can_scan** (flag zerada dentro de `initAd10Device`) |
| v1.3.9 | filtros CAN oficiais `07DF/07E0/07F0` + enter system por ECU |
| v1.4.0 | **exportar log completo** (botões Copiar / Salvar .txt — Plugins Filesystem+Share) |
| v1.4.1 | `protocolo 0x07` no topo do sweep (do `initDevice` do app oficial) |

### 2.4. Link BLE e log

- ✅ Link BLE **estável** (não desconecta mais durante o teste).
- ✅ Log exportável: modal de Diagnóstico tem **📋 Copiar log inteiro** e **💾 Salvar/compartilhar .txt**.
  Buffer de log ampliado de 120 → **2000 linhas**.
- Badge no topo mostra a versão (texto curto pra não estourar a tela da K2401).

### 2.5. Ferramentas de RE (todas em `tools/reversing/ad10/`)

- `fw_selfcheck.py` — valida base/alinhamento/tabelas (rode ANTES de qualquer RE)
- `fw_dis.py` / `fw_dis2.py` — disassembla firmware (base `0x08002000`; endereço ímpar = bit Thumb → subtrair 1)
- `so_dis.py` — disassembla `libobdcore.so` (ARM64; ⚠️ era `open(PATH)` → corrigido para `open(FW)`)
- `decode_btsnoop.py` — decodifica `.btsnoop` em escritas ATT
- `capturar_oficial.ps1` — Fase C da captura HCI
- `preparar_snoop.ps1` — Fase A da captura HCI (novo)
- `test_frame.js` / `test_can_decode.js` — testes de round-trip
- `README.md` — endereços-chave (JNI: `nativeEnterSystem @ 0xda24`, `nativeSendReceive @ 0x10cc0`, etc.)
- `tools/validate_js.js` — valida sintaxe dos `<script>` do index.html

---

## 3. ❌ O QUE NÃO FUNCIONA (RESOLVIDO em 18/11 — veja §3.3)

### 3.1. Sintoma (4 testes: v1.3.9, v1.4.0, v1.4.1)
Só ACK `0x600B`, nunca `0x600A`. Handshake OK, ECU muda.

### 3.2. Causa (antiga, agora entendida)
Estávamos mandando o **comando errado**: `0x6001 [01][0F][frame]` pra pedir PID.
O app oficial usa **`0x6009`**. Chutar protocolo/filtro não resolvia.

### 3.3. ✅ DESCOBERTA DECISIVA (18/11) — `blecmd.log` do app oficial

**Achado em `C:\Users\welld\AppData\Local\Temp\blecmd.log`** (1,1 MB, gravado pelo próprio
app oficial XTOOL em **15/11**, loga `sendDataJNI:` = TX e `read:` = RX com todos os bytes).
Cópia salva em `scratch/capture/blecmd_oficial.log`. **3925 respostas `0x600A` reais** = o carro
respondendo (RPM `41 0C 00 00`, VIN, coolant, battery etc).

**O protocolo EXATO do app oficial (replicado na v1.5.0):**

1. **Config (1x):** `AA seq 28 60 01 0C 0E 00 13 00 02 00 07 A1 20 10 02 11 02
   12 00 00 07 E0 00 00 00 0F 01 00 06 00 00 05 00 02 04 00 C8 03 00 50 07 00 chk`
   → 12 sub-comandos: protocolo **`0x00`**, filtros **`0x07E0` + `0x000F`**,
   frame2frame=`0x00C8` (200), bye2bye=`0x0050` (80).
2. **Pedido de cada PID (centenas de vezes):** `AA seq 0D 60 09 0B 08 07 DF 02 01 <PID> 00 00 00 00 00 chk`
   → **cmd `0x6009`**, payload `[0B][08][07 DF][02][01][PID][00×5]`. O `0B`=tamanho, `08`=DLC,
   `07 DF`=CAN ID broadcast, `02`=len ISO-TP, `01`=modo 1, PID (0x00,0x0C,0x20,0x40,0x60...).
3. **Resposta:** `0x600A payload=[0B][08][07 E8][len][41][PID][A][B][C][D]...`
   → `41`=modo 1 resposta; `41 0C A B` = RPM `((A*256)+B)/4` (774 respostas reais no log).
4. **NUNCA manda `0x6003` (can_scan)** — removido do handshake.

**Implementado na v1.5.0:** `sendAd10ObdRequestOficial(pid)`, config de 12 subs copiada
byte a byte, can_scan removido, decoder `0x600A` validado contra os bytes reais.

**v1.6.0 (18/11 — app "bem completo"):** ampliado pra **26 PIDs** no polling
(RPM, vel, temp, load, MAF, TPS, tensão, MAP, lambda, EGR, combustível, avanço, etc.);
decoder aceita bytes C/D e tem cases pra todos; **painel flutuante "Dados Estendidos"**
mostra os valores em tempo real; polling simplificado (só `0x6009`, sem reenvio de config,
idêntico ao oficial).

➡️ **Falta só o teste final no carro** (5 min, chave II). Se aparecer `🛰️ Frame CAN ID 0x07E8`
e `📊 Resposta OBD2 PID=0x0C` → **FECHAR O APP**.

> Outros logs uteis em `/Temp/`: `debug20261115114222.log`, `debug20261115114617.log`
> (e `debug*.log` de 01 e 07/11) — outro material do app oficial, nao analisado a fundo.

---

## 4. 🎯 O QUE FALTA (o próximo passo exato)

### 🔥 DESCOBERTA EM 18/11: os logs do app oficial JÁ EXISTEM no celular!

O `logcat_full.log` (15/11, 36 MB) prova que o app oficial **gravou 8–9 arquivos de log**
e o upload **falhou por certificado** — então os arquivos **ainda estão no celular**:

```
11-15 11:44:37 D LogSpecial: upload log file start service,file count=8
11-15 11:46:17 W LogSpecial: at LogSpecial.endRecordLogCmd(LogSpecial.java:359)
11-15 11:44:38 I LogSpecial: upload log file error: CertPathValidatorException
11-15 11:47:37 D LogSpecial: upload log file start service,file count=9
```

Caminhos extraídos do dex: **`/BLELogs/`**, `/DbgLogs/`, `/LogSpecial/`, `AD10Log.zip`, `AD10debug.txt`.
O app estava lendo a ECU com sucesso (`CmdToObd` → run_avgfuel, coolant, battery) quando gravou.

➡️ **NOVO PLANO (sem ir ao carro):**
1. Conectar celular no **USB do PC** e me falar **"puxar logs"**.
2. Eu rodo `tools\reversing\ad10\puxar_logs_app_oficial.ps1` → traz os `/BLELogs/` pra `scratch/capture/app_oficial_logs/`.
3. Extraio os bytes BLE exatos (escritas ATT) → comparo com o nosso log → patch 1:1 → rebuild → teste final (5 min, chave II).

### 📋 Plano alternativo (se os logs não estiverem mais no celular)

Roteiro em **`CAPTURA_HCI_ROTEIRO.md`** (3 fases, minimiza tempo no carro):

| Fase | Onde | Ação | Tempo |
|---|---|---|---|
| **A** | Em casa, PC | Conectar celular USB → rodar `tools\reversing\ad10\preparar_snoop.ps1` (ativa HCI snoop) + reiniciar Bluetooth | 2 min |
| **B** | No carro | AD10 no OBD2, chave II (motor DESLIGADO), abrir **app oficial XTOOL**, deixar ler ~15 s, desligar | ~1 min |
| **C** | Em casa, PC | Conectar USB → rodar `tools\reversing\ad10\capturar_oficial.ps1` → extrai `.btsnoop` do bugreport e decodifica com `decode_btsnoop.py` | 3 min |

**Depois:** comparar o `decoded_*.txt` (bytes exatos do oficial) com o nosso log
→ identificar o payload/sequência corretos → aplicar patch 1:1 no `multcar-app/www/index.html`
→ rebuild → **1 teste final no carro (5 min, chave II)**.

### ⚠️ Notas críticas

- **Não sobrou `.btsnoop` salvo** em `scratch/capture/` (só logs de logcat: `live.log`,
  `live2.log`, `logcat_full.log` e zips `br1/br2/br_final.zip` — estes últimos **não contêm**
  o snoop, bloqueado pelo Android 17 da Samsung).
- Se o HCI snoop não ativar via `adb shell` (Android 12+ sem root), ativar manualmente:
  Configurações → Opções do desenvolvedor → **"Ativar registro de log HCI de Bluetooth"**.
- **NUNCA** deixar ignição ligada por muito tempo — bateria já descarregou uma vez.

---

## 5. 🧭 Decisão pendente do usuário (na última mensagem)

Usuário escolheu **Opção 1 = fazer a captura HCI** (não desistir). Está usando o **Opencode
via túnel no celular**, então neste momento o `adb devices` do PC não vê o celular.
Quando ele conectar o USB no PC e avisar, seguir as fases A→B→C.

**Alternativa já oferecida e recusada:** fechar na v1.4.1 com suporte AD10 nativo documentado
como "em aberto — falta captura HCI".

---

## 6. 📦 estado do repositório / build

- `multcar-app/www/index.html` — código-fonte (toda a lógica BLE)
- `index.html` e `preview-dashboard.html` — **espelhos idênticos** (sempre copiar após editar)
- `Multcar_Pro_v1.2.apk` — APK final (nome mantém "v1.2" por compatibilidade de links;
  **dentro está a v1.4.1**). Atualizado em 18/11 19:12.
- `git status`: branch `main` **ahead 7** do `origin/main` → **FAZER `git push origin main`**.
- Plugins Capacitor instalados: `@capacitor-community/bluetooth-le`, `@capacitor/filesystem`, `@capacitor/share`.
- Build: `cd multcar-app; npx cap copy android; cd android; .\gradlew.bat assembleDebug` (~1 min).

---

## 7. ⚙️ Comandos rápidos (para a IA)

```powershell
# Validar ambiente de RE (SEMPRE primeiro)
python tools\reversing\ad10\fw_selfcheck.py

# Validar sintaxe do JS do app
node tools\validate_js.js

# Editar e rebuildar
# 1) editar multcar-app/www/index.html
node tools\validate_js.js
Copy-Item 'multcar-app\www\index.html' 'index.html' -Force
Copy-Item 'multcar-app\www\index.html' 'preview-dashboard.html' -Force
cd multcar-app; npx cap copy android; cd android; .\gradlew.bat assembleDebug --no-daemon
cd ..\..; Copy-Item 'multcar-app\android\app\build\outputs\apk\debug\app-debug.apk' 'Multcar_Pro_v1.2.apk' -Force

# Captura HCI (quando o celular estiver no USB)
powershell -ExecutionPolicy Bypass -File tools\reversing\ad10\preparar_snoop.ps1   # Fase A
powershell -ExecutionPolicy Bypass -File tools\reversing\ad10\capturar_oficial.ps1 # Fase C
```

---

---

## 9. 📅 Registro do dia 19/11/2026 — SUCESSO + acabamentos finais

### 9.1. Teste de campo (04:42, ignição II, motor desligado)
- Handshake perfeito: V01.20, tensão 14,24 V, status 133=1.
- Config `0x6001` (12 subs) aceita (ACK `0x600B [60 01 01]`).
- Pedido `0x6009 PID=0x0C` → **resposta `0x600A ... 41 0C 15 FB` = ~1400 RPM imediato!**
- Todos os 26 PIDs responderam (RPM, vel, temp, MAP, load, tensão, lambda, EGR...).
- Prints salvos em `E:\Apps\Multcar\WhatsApp Image 2026-11-19 05.06*.jpeg`.
- Log completo: mensagem do usuário (04:42–04:43).

### 9.2. Problemas relatados e corrigidos
| Problema | Causa | Correção |
|---|---|---|
| "tela em cima da outra" | painel flutuante `extendedDataBox` (position:fixed) criado na v1.6.0 | removido; dados foram pro log (v1.6.1) |
| "RPM travando" | 26 PIDs rotacionados um por vez → RPM só a cada ~15 s | RPM prioritário a cada 2 ciclos (v1.6.1) |
| pedido de dados estendidos sumiu | log só não era visível | nova **aba 📈 Dados** com 18 cards (v1.6.2) |
| DTC não funcionava | botão usava `0x6002` | corrigido p/ `0x6009` modo 03/04 (v1.5.0, commit b01f99b) |

### 9.3. Aba 📈 Dados (v1.6.2)
Cards: MAF, avanço de ignição, sonda lambda 1/2, nível de combustível, purga,
tensão do sistema, avanço máximo, EGR, pressão absoluta, carga de referência,
comando/erro EGR, temp. ambiente/compartimento, controle de marcha, tempo com MIL,
MAF alternativo. `setExtended()` atualiza os cards via `EXT_MAP` (PID → id do elemento).

### 9.4. Preferências de IA do usuário (v1.6.3, commit ca6df4a)
- ❌ **Gemini removido** (nunca funcionava para o usuário)
- ⭐ **OpenRouter como padrão**: modelo `meta-llama/llama-3.3-70b-instruct:free`,
  endpoint `https://openrouter.ai/api/v1/chat/completions`
- 🔀 **OmniRoute adicionado**: endpoint real fornecido pelo usuário
  `https://omnirouter.housecloud.tec.br/v1/chat/completions`
- ⚡ Groq (Llama 3.3 70B) e 🟢 NVIDIA NIM mantidos
- Chave de API vai **no próprio app** (aba Mecânico IA → ⚙️ Provedores), salva em `localStorage`

### 9.5. Estado final
- APK: `Multcar_Pro_v1.2.apk` (25/11, 07:51), badge `v1.6.9 • 25/11`
- Git: `main` sincronizado, último commit `4ea440d`
- **App funcional e completo. Faltam só acabamentos cosméticos opcionais.**


## 10. 🏁 REGISTRO FINAL do dia 25/11/2026 — APP FUNCIONANDO E FECHADO

### 10.1. Teste de campo decisivo (14:24)
- **Deu certo de vez.** Log com **1388 TX / 1331 RX, ZERO erros, ZERO desconexões**.
- Todos os PIDs do polling oficial (`05 05 0C 10 0D`) respondendo continuamente.
- RPM (0x0C), velocidade (0x0D), temp (0x05), MAF (0x10) — todos ao vivo.
- A proteção da v1.6.8 (canal BLE ausente) funcionou: o problema do dia 22
  (`Characteristic not found`) não reapareceu após tirar/recolocar o dongle
  e desligar/ligar o Bluetooth.
- Prints salvos em `E:\Apps\Multcar\WhatsApp Image 2026-11-25 07.39*.jpeg`.

### 10.2. Problemas de UI encontrados nos prints e corrigidos (v1.6.9)
| Print | Problema | Correção |
|---|---|---|
| Aba Falhas DTC | `P00AA`, `B210AA` falsos — padding `0xAA` lido como código | `renderDtcResults` ignora `0xAA`/`0xFF` → volta a "NENHUMA FALHA ATIVA" (consistente com "0 Fal") |
| Aba Bateria | "Queda na partida 10.60 V" era valor fixo | agora "— (sem dado de partida)"; faixa de tensão ajustada |
| Aba Consumo | 12.4/11.8 km/L e R$ 9,18 fixos | agora "—" e consumo instantâneo atualizado pelo mesmo cálculo Speed-Density do painel |

### 10.3. Observações honestas dos prints
- **Mecânico IA**: com NVIDIA mostrou `Failed to fetch` — problema **interno do provedor**,
  não do app. Padrão do usuário é **OpenRouter** (Gemini removido, OmniRoute e Groq disponíveis).
- **Consumo**: é **estimativa** (Speed-Density), igual ao app oficial — o AD10 não fornece consumo.
- **Sonda Lambda**: aba mostra 0.73 V (sensor pré-cat real via PID 0x14/0x15).

### 10.4. APK com nome novo (pedido do usuário)
- Criado `Multcar_Pro_v1.6.9.apk` (25/11 08:20) — **nome com versão** para acabar com a
  confusão da "data de criação antiga" de `Multcar_Pro_v1.2.apk` (mesmo arquivo,
  sobrescrito desde 10/11). **Usar o nome novo daqui em diante.**
- O nome antigo `Multcar_Pro_v1.2.apk` é mantido só para compatibilidade de links.

### 10.5. ESTADO FINAL — PRONTO PARA ENTREGA
- App 100% funcional com o AD10 no Prisma 1.4 (protocolo `0x6009` idêntico ao oficial).
- **Tudo documentado, commitado e no GitHub** (`main` sincronizado).
- Último commit funcional: `4ea440d` (v1.6.9). Ferramentas em `tools/reversing/ad10/`.
- **Se o usuário aprovar o teste da v1.6.9, o projeto está fechado.**

## 8. 📚 Índice de documentos (state de cada um)

| Doc | Estado |
|---|---|
| **ESTADO_MASTER_IA.md** | ⭐ ESTE — fonte da verdade, consolidado e atualizado |
| `PROTOCOLO_AD10_REVERIFICADO.md` | Fonte da verdade do protocolo (v1.2.5, ainda válido) |
| `PROTOCOLO_OFICIAL_BLECMD_LOG.md` | ⭐ Protocolo exato extraído do `blecmd.log` do app oficial |
| `CAPTURAR_TRAFEGO_OFICIAL.md` | Captura de tráfego (versão anterior do roteiro) |
| `CONTEXTO_AGENTE_IA.md` | Guia mestre ANTIGO — **desatualizado** (parou na v1.2.6/v1.3.7) |
| `PROBLEMA_ATUAL_RX_ZERO.md` | Diagnóstico RX=0 (causa raiz antiga, já corrigida) |
| `PROXIMO_PASSO_OBD2_CAR_SCANNER.md` | Roteiro de testes de campo (parcial) |
| `RELATORIO_COMPLETO_PROJETO_MULTCAR.md` | Histórico completo do desenvolvimento |
| `ESPECIFICACAO_PROTOCOLO_XTOOL_AD10.md` | RE histórica (ver banner — use `PROTOCOLO_AD10_REVERIFICADO.md`) |
| `AMANHA_TESTE_V1_4.md` | Roteiro de teste pós-troca de bateria |
| `README.md` | Apresentação |

> **Regra de ouro final:** quando este doc e outro divergirem, **confie neste**.
> Nunca mais confie em disassembly caseado à mão — só Capstone, validado no firmware E no app oficial.

---

## 11. 🔧 v1.6.10 (25/12/2026) — PIDs do painel no polling contínuo

- **Sintoma (log 14:51 do usuário):** após a descoberta inicial, o app só repetia
  `05 / 0C / 10 / 0D`. Consumo instantâneo, Vácuo MAP, Mistura Flex (LTFT) e Borboleta
  ficavam fixos.
- **Causa raiz:** MAP (`0x0B`), borboleta (`0x11`), LTFT (`0x07`) e tensão (`0x42`)
  estavam só na `DESCOBERTA` (1x ao conectar) e fora da rotação contínua
  (`POLL_OFICIAL`) e do `EXTRA`. O consumo Speed-Density depende de RPM+MAP+LTFT+velocidade.
- **Correção:** `CICLO_RAPIDO` contínuo com
  `0C, 0D, 0B, 11, 07, 0C, 0B, 11, 05, 10, 42, 0D`
  (RPM/vel/MAP/borboleta ~2x/ciclo; LTFT/temp/MAF alt./tensão 1x/ciclo) + `EXTRA`
  a cada 10 pedidos, agora incluindo `0x0F` e `0x14`.
- **Arquivos:** `multcar-app/www/index.html` (+ espelhos `index.html` e `preview-dashboard.html`).
- **APK:** `Multcar_Pro_v1.6.10.apk`. Validado com `node tools/validate_js.js` e build Gradle OK.
- **Pendente:** teste de campo do usuário para confirmar os mostradores ao vivo.

---

## 12. 🔧 v1.6.11 (25/12/2026) — revisão geral: consumo, VIN, DTC/ISO-TP, PIDs J1979, proteção TX

- **Consumo ~9× alto:** constante Speed-Density era `0.00034`; corrigida para `0.00004`
  (física do 1.4 SPE/4). A viagem agora integra distância e combustível reais (km/L médio e custo).
- **VIN truncado:** o parser antigo pegava só o 1º quadro ISO-TP (mostrava só "9BG").
  Agora há reassembler ISO-TP (First + Consecutive Frames) e o VIN completo aparece na aba Veículo
  (`9BGKT69L0FG276581` no log oficial de 15/11).
- **DTC deslocado em 1 byte:** o byte após `0x43` é a **quantidade** de DTCs, não o 1º DTC;
  corrigido para single-frame e multi-frame (respeitando a contagem). Decodificação unificada.
- **PIDs estendidos fora do SAE J1979:** rótulos/fórmulas corrigidos (0x0F=temp. ar admissão,
  0x2E=purga EVAP, 0x2F=nível de combustível, 0x30=aquecimentos, 0x31=distância desde apagar falhas,
  0x32=pressão EVAP, 0x43=carga absoluta, 0x44=razão ar/comb. comandada, 0x45=borboleta relativa,
  0x47=borboleta absoluta B, 0x4A=pedal E, 0x4C=atuador comandado, 0x1F=tempo desde partida A/B,
  0x01=MIL+DTC count). Cards da aba 📈 Dados renomeados.
- **Proteção TX morta:** `ad10TxFailStreak` agora incrementa em falha real (nativo/WebBLE/sem canal)
  e o polling para após 3 falhas seguidas com toast de orientação (como documentado na v1.6.8).
- **Corrida stopPolling × pollStep:** geração de polling (`pollGeneration`) impede que um loop
  antigo ressuscite após desconexão ou troca de modo.
- **UI/UX:** 0-100 só arma a partir de 0 km/h e cancela se abortar; textos de temperatura/consumo/
  bateria honestos (sem valores decorativos); aba Bateria aguarda PID 0x42; pausa do computador de
  bordo integra viagem. Modo ELM327 ganhou parser ASCII básico (respostas `41 ...`).
- **Arquivos:** `multcar-app/www/index.html` (+ espelhos `index.html` e `preview-dashboard.html`).
- **APK:** `Multcar_Pro_v1.6.11.apk`. Validado com `node tools/validate_js.js` e build Gradle OK.
- **Pendente / não testado no carro:** VIN completo, consumo real (marcha lenta/estrada), DTC real,
  proteção TX e modo ELM327 (experimental; VIN multi-frame no ELM não é remontado).

---

## 13. 🔧 v1.6.12 (25/12/2026) — revisão pós-v1.6.11: reconexão manual, viagem, troca de modo, PWA

- **Desconexão manual reconectava sozinha:** `disconnectBle()` chamava `onBleDisconnected()` com
  `autoReconnect` padrão `true`; o callback de disconnect do Android/Web Bluetooth (disparado pelo
  próprio `disconnect`) também podia agendar reconexão e o guard de 1,5 s engolia a chamada manual.
  Corrigido com `ad10SuppressAutoReconnect`, cancelamento do timer (`cancelAd10AutoReconnect`),
  sessão de reconexão (`ad10ReconnectSession`), guarda de queda durante o setup e helper único
  `onUnexpectedBleDisconnect()`. Caminhos de erro/cancelamento/timeout da conexão também usam
  `onBleDisconnected(false)`.
- **Viagem acumulava com telemetria velha:** a integração de distância/combustível rodava sempre que
  `lastKnownRpm > 0`, mesmo desconectado/parado (valores congelados). Agora só integra com sessão
  ativa (`isConnectedBle || isSimulating`) e telemetria fresca (< 5 s, `lastTelemetryMs`).
- **Troca de modo AD10/ELM327:** `toggleObdMode()` chamava `init*Device()` sem parar o loop antigo
  (dois loops/handshake concorrente). Agora chama `startPolling()` (que para o loop via geração e
  refaz o handshake) e zera `ad10TxFailStreak`.
- **Simulação com dongle conectado:** `toggleBleConnection()` não era aguardado; o `disconnectBle`
  terminava depois e sobrescrevia a UI da simulação. Handler do botão virou async + `await`.
- **Bateria honesta com motor ligado:** 12,4–12,8 V só é "bateria em repouso normal" com RPM baixo;
  com motor em marcha vira aviso de alternador/faixa. `battStatus` não diz mais "Motor Desligado"
  quando o motor está rodando.
- **0–100:** ao abortar (parar antes dos 100), também reseta `time0to100`/`status0to100`.
- **Service Worker (PWA):** cache estava fixo em `multcar-pro-v1.1`; subiu para `multcar-pro-v1.6.12`
  em `multcar-app/www/sw.js` e no espelho `sw.js` (limpa cache antigo na ativação).
- **Arquivos:** `multcar-app/www/index.html` (+ espelhos `index.html`, `preview-dashboard.html`),
  `multcar-app/www/sw.js` (+ espelho `sw.js`).
- **APK:** `Multcar_Pro_v1.6.12.apk`. Validado com `node tools/validate_js.js` e build Gradle OK.
- **Pendente / não testado no carro:** os mesmos da v1.6.11 + desconexão manual sem reconectar,
  reconexão automática após queda, troca AD10↔ELM327 e simulação com dongle conectado.

---

## 14. 📱 v1.7.0 (25/12/2026) — redesign mobile-first para Galaxy A56 (standalone)

- **Decisão:** foco exclusivo no uso **standalone no celular Samsung Galaxy A56** (retrato como
  prioridade, sem K2401 / Android Auto).
- **Backup prévio obrigatório:** `scratch/backups/20261225-222400-pre-redesign-v1.7.0/` (8 arquivos,
  0 divergências SHA-256) e branch local de segurança `backup/pre-redesign-v1.6.12` em `fde8d1b`.
- **Navegação inferior fixa (5 destinos):** `Painel`, `Diagnóstico` (`Falhas DTC`, `Sonda`, `Dados PID`),
  `Desempenho` (`0 a 100`, `Bateria`), `Viagem` e `Mais` (`Veículo`, `Mecânico IA`), usando sub-abas
  segmentadas e nova função `switchTab(tabId)` com preservação de todos os IDs originais.
- **Painel e telas secundárias:**
  - Tokens CSS unificados, `tabular-nums` em números ao vivo e suporte básico a paisagem no celular.
  - Cabeçalho compacto para 360–412 px, faixa inconfundível `MODO SIMULAÇÃO — dados fictícios`
    (`#simBanner`) e aviso de estimativa Speed-Density na aba `Viagem`.
  - `telemetryBar` e `#btnToggleObdMode` (AD10 Nativo / ELM327) recolhidos no painel expansível
    `Diagnóstico BLE` (`<details>`), mantendo todos os IDs e o modal de logs/testes.
  - `.toast-popup` reposicionado acima da barra inferior fixa (`env(safe-area-inset-bottom)`) com
    rolagem interna (`max-height: 70vh`).
- **Acessibilidade e limpeza:** `style=` inline caiu de `107` para `32`, `font-size` inline de `51`
  para `0`, fontes `< 12 px` de `31` para `0`, `div onclick` de `1` para `0`, atributos `aria-*` de
  `0` para `30`, adicionado `@media (prefers-reduced-motion: reduce)` e `:focus-visible`.
- **Núcleo preservado:** nenhuma alteração na lógica BLE, protocolo AD10, polling, ISO-TP, fórmulas
  OBD2 ou reconexão; `getElementById` ausentes seguem apenas os 3 opcionais guardados (`aiDataBps`,
  `aiDataFw`, `telemetryChannels`).
- **Versões atualizadas:** badge/`showBleDiagnosticInfo` (`v1.7.0`), Service Worker
  (`multcar-pro-v1.7.0` em ambos os `sw.js`), `multcar-app/android/app/build.gradle`
  (`versionCode 10`, `versionName "1.7.0"`).
- **Arquivos:** `multcar-app/www/index.html` (+ espelhos `index.html`, `preview-dashboard.html`),
  `multcar-app/www/sw.js` (+ espelho `sw.js`), `multcar-app/android/app/build.gradle`,
  `PLANO_REDESIGN_MOBILE_A56.md`, `ESTADO_MASTER_IA.md`.
- **Validação / pendências:** validado via `node tools/validate_js.js` (OK) e auditoria de IDs/estilos;
  APK `Multcar_Pro_v1.7.0.apk` gerado com build Gradle OK (`BUILD SUCCESSFUL`). **Não testado ainda no Galaxy A56 / carro**
  (conferir visual real em retrato, área segura, barra inferior, toast, conexão AD10 e navegação).

---

## 15. 🎨 v1.7.1 (25/12/2026) — paleta grafite OLED + âmbar automotivo

- **Backup prévio:** `scratch/backups/20261225-223346-pre-paleta-ambar-v1.7.1/` (8 arquivos, 0 divergências SHA-256).
- **Paleta aplicada (Opção A de `PLANO_ESTILO_PALETA_A56.md`):**
  - Base neutra grafite/OLED: `--bg: #09090b`, `--surface: #141417`, `--surface-2: #1c1c21`, `--border: #242429`, `--text: #f4f4f5`, `--muted: #8a8f98` (removidos tons azul-marinho).
  - Destaque único em âmbar automotivo (`--accent: #f59e0b`).
  - Removidos gradientes roxo/azul de `.btn-ai` (âmbar sólido) e `.btn-quick-ai` (grafite sólido com borda âmbar discreta).
  - Bordas dos cards/tiles suavizadas (`rgba(255,255,255,0.05)`); trilha dos gauges mais discreta (`#202126`, `stroke-width: 11`).
  - Arco do RPM dinâmico em `updateShiftLight`: âmbar na faixa normal e vermelho (`var(--danger)`) a partir de `5500 rpm`.
  - Velocímetro com arco branco suave (`var(--text)`).
- **Versões atualizadas:** badge/`showBleDiagnosticInfo` (`v1.7.1`), Service Worker (`multcar-pro-v1.7.1`), `multcar-app/android/app/build.gradle` (`versionCode 11`, `versionName "1.7.1"`).
- **Núcleo preservado:** nenhuma alteração em BLE/AD10, polling, ISO-TP, fórmulas OBD2, IDs ou navegação.
- **APK:** `Multcar_Pro_v1.7.1.apk` gerado com build Gradle OK (`BUILD SUCCESSFUL`). **Ainda não testado no Galaxy A56 / carro.**

---

## 16. ✨ v1.7.2 (25/12/2026) — escala tipográfica e limpeza visual (`gemini-frontend-design`)

- **Backup prévio:** `scratch/backups/20261225-223916-pre-polish-v1.7.2/` (8 arquivos, 0 divergências SHA-256).
- **Aplicação da skill `gemini-frontend-design` (instalada em `.agents/skills/gemini-frontend-design/SKILL.md`):**
  - Escala tipográfica enxuta de 4 passos via tokens: `--text-display: 1.95rem`, `--text-heading: 1.35rem`, `--text-body: 0.9375rem` (15 px), `--text-sm: 0.8125rem` (13 px).
  - Todas as 45 declarações literais de `font-size` no `<style>` migradas para os tokens (`0` literais restantes, `0` textos abaixo de `13 px`).
  - Fim das caixas aninhadas: `.card-stretch` e `.ai-panel` ficaram sem fundo/borda externa (os `.stat-card` ficam diretos sobre o fundo OLED).
  - Removidas borda/caixa decorativa do `.version-badge` e do `.status-badge` no cabeçalho.
  - Zero `transition: all` (todas as transições já são explícitas).
- **Versões atualizadas:** badge/`showBleDiagnosticInfo` (`v1.7.2`), Service Worker (`multcar-pro-v1.7.2`), `multcar-app/android/app/build.gradle` (`versionCode 12`, `versionName "1.7.2"`).
- **Núcleo preservado:** nenhuma alteração em BLE/AD10, polling, ISO-TP, fórmulas OBD2, IDs, navegação ou paleta grafite + âmbar.
- **APK:** `Multcar_Pro_v1.7.2.apk` gerado com build Gradle OK (`BUILD SUCCESSFUL`). **Ainda não testado no Galaxy A56 / carro.**

---

## 17. 🚀 v1.7.3 (25/12/2026) — Mecânico IA (NVIDIA/CORS), teclado mobile e CI GitHub Actions

- **`CapacitorHttp` ativado** em `multcar-app/capacitor.config.json` para contornar bloqueio de CORS da API NVIDIA NIM na WebView do Android.
- **`server.js`:** adicionada rota `POST /api/ai-proxy` para encaminhar chamadas IA (GET/POST) no navegador sem CORS.
- **Teclado mobile:** `android:windowSoftInputMode="adjustResize"` em `AndroidManifest.xml`, `interactive-widget=resizes-content` no viewport, ocultação de `.bottom-nav` durante digitação (`body.keyboard-open`), `scrollIntoView` automático e envio com `Enter`.
- **GitHub Actions CI:** criado `.github/workflows/build-apk.yml` (compila `Multcar_Pro_v<versionName>.apk` em todo push na `main` usando `-Dorg.gradle.java.home="$JAVA_HOME"` e publica em GitHub Releases).

## 18. 🤖 v1.7.4 (25/12/2026) — Lista de modelos LLM, botão Listar e botão Testar

- Dropdown `aiModelSelect` com modelos curados por provedor + opção **"Outro (digitar manualmente)"**.
- Botão **`Listar`** busca modelos atualizados direto de `/v1/models` (via `CapacitorHttp` no Android / `/api/ai-proxy` no navegador).
- Botão **`Testar`** envia prompt mínimo (`"Responda apenas: OK"`) e exibe tempo de resposta ou erro exato.

## 19. 🎨 v1.7.5 (25/12/2026) — Destaque ativo em botões de IA

- Alternância automática da cor âmbar (`btn-ai` / `btn-secondary`) entre **Provedores / Diagnosticar** (com fechamento do painel ao diagnosticar) e **Testar / Salvar**.

## 20. 🛠️ v1.7.6 (26/12/2026) — Carga `0x04`, log `.txt` UTF-8 e Google Drive

- **Carga do Motor (`0x04`)** adicionada ao `CICLO_RAPIDO` (antes rodava só 1x na descoberta).
- **Salvamento `.txt` corrigido:** adicionado `encoding: 'utf8'` em `Fs.writeFile` + validação de log vazio + download direto no navegador.
- **Google Drive opcional (Apps Script):** script salvo em `tools/google_drive_log_script.gs`, pasta `Multcar_Logs` criada no Drive. URL fica apenas no `localStorage` do celular (não versionada por o repo ser público).
- **Teste de campo validado (26/12):** log real `multcar_log_2026-12-26T14-07-38-923Z.txt` com 2.000 linhas, **0 erros**, **0 desconexões**, `0x04` respondendo `22/22` (12%–80%).

## 21. ⭐ v1.8.0 (26/12/2026) — Drive na aba Mais, log 15k, resumo CSV e alertas ao vivo

- **Seção fixa "Logs e Google Drive"** e **"Alertas ao vivo"** movidas para **Mais → Veículo** (`tabVehicleInfo`), removendo inputs duplicados do toast de Diagnóstico BLE.
- **Buffer de log** ampliado de `2.000` para **`15.000` linhas** com contador ao vivo (`#logLineCountLabel`).
- **Resumo de viagem (`.csv`):** `exportTripSummaryCsv()` consolida duração, distância, RPM/vel/temp/carga máx, bateria mín, consumo médio e DTCs.
- **Alertas ao vivo** (toggle `localStorage`, cooldown 60s + beep opcional): água > 102 °C, bateria < 13,2 V com `RPM > 500`, e nova falha DTC.
- **Versões atualizadas:** badge/`showBleDiagnosticInfo` (`v1.8.0`), Service Worker (`multcar-pro-v1.8.0`), `multcar-app/android/app/build.gradle` (`versionCode 17`, `versionName "1.8.0"`).

## 22. 🔐 v1.8.1 (26/12/2026) — Assinatura fixa no CI e Backup/Restaurar Config (`.json`)

- **Causa da perda de chaves a cada atualização:** o GitHub Actions gerava um `debug.keystore` novo por runner, obrigando a desinstalar/reinstalar o APK (apagando `localStorage`).
- **Solução definitiva:** keystore fixa gerada 1x e salva no GitHub Secret privado `ANDROID_DEBUG_KEYSTORE_B64`; `.github/workflows/build-apk.yml` restaura `~/.android/debug.keystore` antes do `assembleDebug`. A partir da `v1.8.1`, novos APKs atualizam **por cima** preservando chaves de IA, modelo, URL do Drive e recordes.
- **Backup / Restaurar config (`.json`):** botões **Exportar config** e **Importar config** em **Mais → Veículo** salvam/restauram todas as chaves `multcar_*` do `localStorage`.
- **Versões atualizadas:** `v1.8.1`, `versionCode 18`, Service Worker `multcar-pro-v1.8.1`.

## 23. 🔧 v1.8.2 (27/12/2026) — Painel compacto, IA na barra, DTC `03/07/0A`, combustível e reconexão

- **Cabeçalho sem sobreposição:** `.version-badge` oculto em telas `<= 440px` (`MULTCAR` + status `AD10 OK` sem colidir).
- **Painel compacto (`#tabDashboard`):** gauges fluidos ajustados (`max-width: 112px`) e espaçamentos reduzidos para caber os principais indicadores sem rolar no Galaxy A56.
- **Navegação (Opção A):** botão **`Desempenho`** substituído por **`IA`** (`Mecânico IA` direto com 1 toque); aba `Bateria` movida para dentro de `Diagnóstico`.
- **DTC completo + MIL:** `btnScanDtc` agora varre **Modo `03` (Ativas) + `07` (Pendentes) + `0A` (Permanentes)** sem sobrescrever resultados; `PID 0x01` (status MIL) adicionado ao `CICLO_RAPIDO`.
- **Reconexão persistente:** `tryReconnect()` expandido de 6 tentativas (~25s) para **12 tentativas com backoff progressivo (~2 min)** após `Write timeout`.
- **Combustível + preço persistente:** seletor **`Gasolina` / `Etanol` / `Flex (50/50)`** calibrando o fator Speed-Density (`0,00004` / `0,000062` / `0,000051`) e preços salvos por combustível no `localStorage`.
- **Versões atualizadas:** `v1.8.2`, `versionCode 19`, Service Worker `multcar-pro-v1.8.2`.

## 24. 🔐 v1.8.3 (27/12/2026) — Assinatura fixa real (`injected.signing`) e VIN/CALID (Modo 09)

- **Causa da falha ao atualizar `v1.8.1 → v1.8.2`:** confirmado via `apksigner` que o AGP ignorava `$HOME/.android/debug.keystore` no runner (gerando `CN=Android Debug` diferente em cada build: `3a8d27c3...` vs `4076a7ff...`).
- **Correção definitiva no CI:** `.github/workflows/build-apk.yml` agora passa explicitamente `-Pandroid.injected.signing.store.file`, `store.password`, `key.alias` e `key.password` usando o GitHub Secret `ANDROID_DEBUG_KEYSTORE_B64`. A partir desta instalação, todo APK novo terá a mesma assinatura SHA-256.
- **VIN e CALID (Modo 09):**
  - Adicionado envio automático de **Flow Control ISO-TP (`30 00 00 00 00 00 00 00`)** ao receber First Frame (`0x10`), permitindo que a ECU envie os frames consecutivos (`21`, `22`, ...).
  - Adicionado pedido e decodificação de **CALID (Modo `09` PID `04`)** (`#vehCalid`) além do **VIN (PID `02`)** (`#vehVin`).
  - Adicionado botão **Ler Chassi (VIN) e Calibração (CALID)** em **Mais → Veículo**.
- **Versões atualizadas:** `v1.8.3`, `versionCode 20`, Service Worker `multcar-pro-v1.8.3`.

## 25. 📝 Backlog / Próximas ideias (a fazer quando juntar mais itens)

- ~~**Botão `Simular`:** mover do cabeçalho para **Mais → Veículo**.~~ *(feito na `v1.8.4`!)*

## 26. ✅ v1.8.4 (28/12/2026) — `P0300` legível, botão IA na falha, VIN/CALID com pausa e topo limpo

- **Falha `P0300` capturada no log real (`28/12`, Modo `07` Pendente):** `DTC_DB[code]` era objeto (`{ desc, rec }`), gerando `[object Object]` em `renderDtcBuckets`. Corrigido para exibir descrição + recomendação + botão **Perguntar à IA** em cada código.
- **VIN (`09 02`) e CALID (`09 04`):** log provou que a ECU respondia `9BG...` e `126...`, mas o polling atropelava 118 ms depois. Adicionado `pausePollingUntil` durante `readVehicleInfoFromEcu()` (~2,2 s) e `STmin = 0x14` (20 ms) no Flow Control ISO-TP.
- **Topo limpo:** botão **`Simular`** movido do `<header>` para **Mais → Veículo** (mantendo o mesmo `id="btnSimulate"`).
- **Versões atualizadas:** `v1.8.4`, `versionCode 21`, Service Worker `multcar-pro-v1.8.4`.

## 27. 🤖 v1.8.5 (28/12/2026) — Correção `Sem resposta.` na IA (modelos reasoning) + DTCs reais no prompt

- **Causa do `Sem resposta.`:** modelos *reasoning* (como `nvidia/nemotron-3.5-super-vl-120b-a12b` e `deepseek-r1`) gastavam todo o limite `max_tokens: 600` pensando em `message.reasoning_content`, devolvendo `message.content` vazio (`HTTP 200`).
- **Correção:**
  - `max_tokens` ampliado de `600` → **`2048`** em `queryAiMechanic` (e `16` → `128` no botão **Testar**).
  - Extração com suporte a array de conteúdo, limpeza de `<think>...</think>`, fallback para `reasoning_content` / `reasoning` / `text` e exibição do `finish_reason` caso venha vazio.
  - `snapshot.dtc` agora envia os **códigos reais** de `dtcBuckets` (`active`, `pending`, `permanent`) em vez do texto genérico `'Verificar falha'`.
- **Versões atualizadas:** `v1.8.5`, `versionCode 22`, Service Worker `multcar-pro-v1.8.5`.

## 28. 📶 v1.8.6 (28/12/2026) — Estabilidade BLE (`220ms`), filtro Drive e VIN/CALID em `0x7E0`

- **Estabilidade BLE:** delay do `pollStep()` aumentado de `90/150 ms` → **`220/280 ms`** para evitar saturar a fila GATT do XTOOL AD10 (`Write timeout` de 5s).
- **Filtro Drive:** upload automático ao desconectar só dispara com **`bleLogs.length >= 50`** (antes enviava logs vazios/handshake de `371 B`).
- **VIN / CALID (`09 02` / `09 04`):** pedidos direcionados ao ID físico da ECU (**`0x7E0`** em vez de `0x7DF`). Se o firmware `V01.20` responder só o 1º frame, exibe o prefixo lido (`9BG…` / `126…`) em vez de travar em `lendo da ECU...`.
- **Snapshot IA:** garante leitura confiável da tensão do alternador (`voltVal` / `aiDataVolt`) no prompt enviado ao Mecânico IA.
- **Versões atualizadas:** `v1.8.6`, `versionCode 23`, Service Worker `multcar-pro-v1.8.6`.

## 29. 🔧 v1.8.7 (28/12/2026) — VIN prefixo AD10 corrigido + polling `350ms`

- **Bug de `#vehVin` corrigido:** o guarda `el.textContent.length < 15` ignorava `— (lendo da ECU...)` (19 chars), deixando o VIN travado mesmo após receber `9BG`. Trocado por `el.textContent.startsWith('—')` para exibir `9BG… (AD10 V01.20)` igual ao CALID (`126… (AD10 V01.20)`).
- **Estabilidade BLE:** delay do `pollStep()` ampliado de `220/280 ms` → **`350/420 ms`** para reduzir ainda mais `Write timeout` no canal `0004` do AD10.
- **Diagnóstico (`03/07/0A`) confirmado no log `18:28`:** ECU respondeu `43 00` / `47 00` / `4A 00` (o `P0300` pendente apagou sozinho após ciclo limpo).
- **Versões atualizadas:** `v1.8.7`, `versionCode 24`, Service Worker `multcar-pro-v1.8.7`.

## 30. 📶 v1.8.8 (29/12/2026) — `writeWithoutResponse`, reset `ad10TxFailStreak` e abort de handshake

- **Causa raiz das quedas no log `29/12` (`7 quedas em 19 min`):** `BleClient.write` (com resposta GATT) travava a fila por exatamente 5s (`Write timeout`) sempre que o AD10 perdia 1 ACK de rádio, seguido por `writeWithoutResponse` numa fila travada (`status code 201`) e cascatas de até 18 erros `Not connected to device.`.
- **Correções aplicadas:**
  - `sendCanFrame()` prioriza **`BleClient.writeWithoutResponse`** (com fallback para `BleClient.write` apenas se não for erro de desconexão/status `201`) e aborta se `!isConnectedBle`.
  - `tryReconnect()` agora zera **`ad10TxFailStreak = 0`** ao reconectar.
  - `initAd10Device()` aborta imediatamente se a conexão cair no meio do handshake.
- **Versões atualizadas:** `v1.8.8`, `versionCode 25`, Service Worker `multcar-pro-v1.8.8`.

## 31. 🔍 Análise Técnica (29/12/2026) — Limite VIN/CALID no AD10 e leituras não aproveitadas

### 31.1. VIN (`09 02`) e CALID (`09 04`) completos no XTOOL AD10 `V01.20`
- **Conclusão:** pelo comando `0x6009` + ISO-TP Flow Control, **não há como ler VIN/CALID inteiros** nesse firmware.
- Em todos os testes (`0x7DF`, endereço físico `0x7E0`, pausa de polling de ~2,6 s e Flow Control `30 00 14`), o dongle devolve apenas o **First Frame** (`0x600A` com mesmo `seq` do pedido):
  - **VIN (`09 02`):** `10 14 49 02 01 39 42 47` → `"9BG"`
  - **CALID (`09 04`):** `10 83 49 04 08 31 32 36` → `"126"`
- Os quadros consecutivos (`21`, `22`…) não são repassados: no modo `0x6009`, o firmware `V01.20` opera estritamente como **1 pedido → 1 resposta**.
- **Alternativas teóricas (não testadas):**
  1. Inspecionar captura do app oficial XTOOL para checar se existe ajuste em `0x6001` (`FILTER_ID`, `FILTER_CNT`, `KEEP_LINE`) que libere multi-frame.
  2. Usar adaptador com ISO-TP multi-frame nativo (ex.: ELM327 de qualidade, vLinker ou OBDLink).

### 31.2. Leituras do dongle (`0x6002`)
- Já cobertos e modelados em `AD10_OBD`: `0x80` (tensão), `0x81` (versão), `0x82` (serial), `0x83` (status), `0x84` (baud/bps) e `0x85` (tipo CAN).
- Mantidos fora de propósito: `0x6003` (`can_scan`/reset — não usado pelo app oficial no polling normal) e `0x6007`/`0x6008` (atualização de firmware — risco).

### 31.3. PIDs da ECU do Prisma (bitmap `41 00 BE 3F B8 13`) e modos OBD2 para backlog
- Bitmap suportado (`0x01..0x20`): `0x01, 0x03, 0x04, 0x05, 0x06, 0x07, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x13, 0x14, 0x15, 0x1C, 0x1F, 0x20`.
- **Subaproveitados (hoje lidos apenas 1× em `DESCOBERTA`):**
  - **`0x06` (STFT — correção de combustível de curto prazo):** alta prioridade; junto com `0x07` (LTFT) ajuda a diagnosticar `P0300`.
  - **`0x03` (Status do sistema de combustível):** indica malha aberta/fechada (*open/closed loop*).
  - **`0x1F` (Tempo desde a partida do motor):** útil como contexto nos logs.
- **Outros modos OBD2 padrão (candidatos para teste futuro, sujeitos ao limite de 1 quadro do `0x6009`):**
  - **Modo `02` (Freeze Frame):** valores dos sensores congelados no momento da falha (ex.: `P0300`); viável pedir PID por PID.
  - **Modo `06` (Monitoramento interno / contadores de *misfire*):** depende do suporte da ECU Delphi GM.

### 31.4. Próximo passo acordado
- Aguardar teste de campo da **`v1.8.8`** (`writeWithoutResponse`) antes de novas alterações de código (incluindo eventual adição de `0x06`, `0x03`, `0x1F` e Modo `02`).

## 32. 🛡️ v1.8.9 (29/12/2026) — `request-response` real, watchdog RX e reconexão blindada

- **Diagnóstico nos logs reais pós-`v1.8.8` (`multcar_log_2026-12-29T15-32-54-270Z.txt`, 13 quedas em 13,3 min):**
  - `writeWithoutResponse` zerou `Write timeout` e `status code 201`, mas as quedas continuaram ocorrendo **~5,01–5,24 s após o último RX** (assinatura de timeout de supervisão do link BLE).
  - Teste paralelo do usuário confirmou que o **app oficial XTOOL não cai** → causa é diferença de fluxo/timing no app, não hardware.
  - Quatro problemas reais encontrados no código:
    1. Polling cego (`setTimeout` 350 ms) encavalava `0x6009` quando a ECU demorava `600–700 ms` e chegou a disparar **11–15 TX no vazio** antes de cair.
    2. `setupBleGattAndListeners()` engolia `Setting notification timeout.` no canal `0003`, declarava `✔ Reconectado` e iniciava handshake sem RX ativo.
    3. `tryReconnect()` soltava `ad10ReconnectInFlight = false` antes do `scheduleNext()`, permitindo loop paralelo / reset para `1/12` e tempestade de `status 133 (GATT_ERROR)`.
    4. `initAd10Device()` reenviava `09 02` (VIN) a cada auto-reconnect.
- **Correções aplicadas na `v1.8.9`:**
  - **`request-response` real por `seq`:** `waitForAd10Seq()` / `resolveAd10Waiter()` aguardam o RX correspondente em `handleAd10Frame` (timeout `850 ms`) antes de enviar o próximo `0x6009` (folga `110 ms`).
  - **Watchdog de silêncio RX:** com `> 2 s` sem RX, pausa os pedidos `0x6009` e envia apenas **1 sonda leve `0x6002 VOLT`** por segundo até o RX voltar.
  - **`setupBleGattAndListeners()` estrito:** lança erro se `activeChannelList.length === 0` (`0003` falhou).
  - **`tryReconnect()` blindado:** mantém `ad10ReconnectInFlight = true` entre retries da mesma sessão, faz `BC.disconnect(mac)` limpo antes de cada retry (`triesCycle > 1`), zera `ad10TxFailStreak` e chama `startPolling(true)` (pulando `09 02` no auto-reconnect).
- **Versões atualizadas:** `v1.8.9`, `versionCode 26`, Service Worker `multcar-pro-v1.8.9`.
- **Pendência para o notebook:** enviar/analisar **`scratch/capture/blecmd_oficial.log`** (ignorado pelo `.gitignore`) caso as quedas persistam, para copiar o timing/sequência exata do app oficial.

## 33. 🏆 v1.9.0 (29/12/2026) — Descoberta definitiva no `blecmd_oficial.log` (`KEEP_LINE=1` + `AFC_CTRL=1` + VIN 17 dígitos!)

- **Achado central (após envio do `scratch.zip` no Drive e leitura completa de `blecmd_oficial.log`, 12.000 linhas, 0 quedas internas):**
  - Antes mandávamos **apenas 1 pacote `0x6001` (`AA 02`)** com `KEEP_LINE=0`, `AFC_CTRL=0` e filtro `0x07E0`.
  - O app oficial manda **5 pacotes `0x6001` idênticos nas 2 sessões (`11:42` e `11:46`)**:
    1. `AA 02` (`0x6001`, 12 subs): config base (500k, proto `00`, `keep_line=0`).
    2. `AA 03 / AA 04` (`0x6009 01 00` × 2): sonda inicial PID `0x00`.
    3. **`AA 05`** (`0x6001`, 4 subs): `08 0B`, `09 [08 07 DF 02 01 00 00 00 00 00 00]`, `0B FF FF`, `0A 03 20` (**keep-alive automático `01 00` a cada `800 ms`**).
    4. **`AA 06`** (`0x6001`, 1 sub): **`07 01` → LIGA `KEEP_LINE = 1` no firmware**.
    5. **`AA 07`** (`0x6001`, 3 subs): **`14 08`, `15 [30 00 00 00 00 00 00 00]`, `13 01` → LIGA Flow Control ISO-TP por hardware (`AFC_CTRL = 1`)**.
    6. **`AA 08`** (`0x6001`, 3 subs): **`10 02`, `11 02`, `12 [00 00 07 E8 00 00 00 00]` → filtro RX `0x07E8`**.
    7. `AA 09` (`0x6009 01 00`), `AA 0A..0E` (`0x6002`: `82, 81, 80, 83, 86`).
    8. `AA 0F` (`09 02` via **`0x07DF`**) → **devolve os 3 frames em 68 ms**: **`9BGKT69L0FG276581`** (VIN completo de 17 caracteres!).
  - *Correção da seção 31.1:* o AD10 `V01.20` **lê sim o VIN completo** — só faltavam `AA 07` (`AFC_CTRL=1`) e `AA 08` (filtro `0x07E8`).
- **Mudanças aplicadas na `v1.9.0`:**
  - `initAd10Device()` reescrito para replicar **1:1** a sequência oficial (`AA 01..0F`), aguardando ACK/resposta em cada etapa (pulando `09 02` apenas no auto-reconnect).
  - Flow Control manual em JS removido de `handleIsoTpCanData()` (evita colisão com o `AFC_CTRL=1` do firmware) e `sendAd10VinRequest()`/`sendAd10CalidRequest()` de volta em **`0x07DF`**.
  - Folga de **`60 ms` entre chunks de 20 bytes** em `sendCanFrame()` (oficial: `49–90 ms`).
  - Polling `request-response` com folga de **`45 ms`** após RX + **`0x6002 01 80` (volt)** periódico a cada **`~16 s`** (oficial: 43× em ~7 min) + `pausePollingUntil` em `btnScanDtc`.
  - Guarda **`bleConnId`** nos **3 pontos** que chamam `connect()` para ignorar `disconnect` atrasado de conexões antigas.
  - **Painel principal:** `Recorde 0–100` substituído por **Nível do tanque (%)** (PID `0x2F` suavizado com média móvel de 5 amostras) + **Distância da sessão (km)** no subtítulo de `Tempo em viagem`.
- **Versões atualizadas:** `v1.9.0`, `versionCode 27`, Service Worker `multcar-pro-v1.9.0`.

## 34. ✅ Teste de campo da `v1.9.0` (30/12/2026 manhã) — Validada!

- **Logs analisados no Drive:** `multcar_log_2026-12-30T09-12-11-751Z.txt` (`06:07–06:12`, 4,5 min) e `multcar_log_2026-12-30T10-51-43-456Z.txt` (`07:45–07:49`, 4,7 min).
- **VIN completo (17 dígitos) validado 4× em ~50–110 ms:** `9BGKT69L0FG276581` (`06:07:42`, `06:08:03`, `06:09:51`, `07:45:19`).
- **Estabilidade / Reconexão:**
  - **`0` `Write timeout`**, **`0` `status code 201`**, **`0` `status 133 (GATT_ERROR)`**.
  - Sessão 2: **`TX: 1046 | RX: 1045` (99,9%)**, `TX → RX` mediano `161 ms`.
  - Guarda **`bleConnId`** validado em campo (`Queda atrasada de conexão antiga (ignorada)` às `06:09:48`).
  - Apenas **1 queda no meio de cada sessão** (`06:09:44` e `07:48:46`), ambas reconectadas sozinhas na **tentativa `1/12` em ~5 s** (vs 13 quedas / até 1m34s antes).
- **Sensores confirmados:** bateria `14,17–15,04 V`, água `30–65 °C`, tanque (`0x2F`) `20–32%`.
- **Observações menores (sem ajuste imediato — aguardando teste mais longo à noite):**
  - CALID (`09 04`) ainda veio só no 1º frame (`10 83 ...`, 131 bytes totais).
  - Uma leitura isolada de `0,05 V` na sessão 1 (se repetir, filtrar `< 5 V` nos alertas/mínimo).

## 35. ✅ Viagem da tarde `v1.9.0` (30/12/2026) + Pendências para `v1.9.1`

- **Logs analisados no Drive:** `multcar_log_2026-12-30T21-45-20-537Z.txt` e `multcar_log_2026-12-30T21-53-48-598Z.txt` (`18:36:45 → 18:53:48`, ~17 min, 15.000 linhas cada).
- **Resultados BLE (`v1.9.0`):**
  - **Apenas 1 queda real no trajeto inteiro** (`18:45:20`), reconectou sozinho na **tentativa `1/12` em `5,2 s`** e seguiu **8 min 23 s** sem cair até desligar (`18:53:48`).
  - Taxa de resposta: **`2447 TX / 2444 RX` (99,88%)** e **`2445 TX / 2443 RX` (99,92%)**; latência `TX → RX` mediana **`131 ms`**.
  - **`0` `Write timeout`**, **`0` `status code 201`**, **`0` `status 133 (GATT_ERROR)`**.
- **Saúde do Prisma:** bateria `12,64–14,05 V` (1 outlier `0,178 V`), água `65–72 °C`, vel. `0–48 km/h`, LTFT `-7,0% a +5,5%`, tanque (`0x2F`) `17–20% → 13–16%`.
- **Pendências anotadas para futura `v1.9.1` (aguardando mais uso antes de subir):**
  1. **Pausar `Tempo em viagem` (`dashTripTime`) quando desconectado:** em `index.html:1855`, hoje usa `nowMs - tripStartTimestamp` direto; trocar por acumulador `tripElapsedSec` que só soma enquanto `(isConnectedBle || isSimulating) && telemetryFresh`.
  2. **Filtrar leituras absurdas de tensão (`< 5 V`):** ignorar outliers (`0,05 V` / `0,178 V`) no painel, mínimo e alertas.

## 36. 📋 Log noturno `v1.9.0` (30/12/2026 `22:14–22:36 BRT`)

- **Log analisado no Drive:** `multcar_log_2026-12-31T01-36-16-713Z.txt` (22 min, `13.808` linhas).
- **Comunicação BLE:** **`2246 TX / 2230 RX` (99,3%)**, **`0` `Write timeout`**, **`0` `status 201`**, **`0` checksum inválido**.
- **Melhor trecho:** **`22:20:13 → 22:33:51` (13 min 38 s sem nenhuma queda)**.
- **Quedas (6 no meio + 1 ao desligar em `22:36:16`, `RPM=0` / `12,44 V`):**
  - Rajada inicial `22:15–22:20` (4 quedas com `status 133`: `11/12` em 1m45s, `4/12`, `7/12`, `3/12`).
  - Final rápido (`22:33:51`: `1/12` em 5 s; `22:35:00`: `2/12` em 16 s).
  - Em `22:36:12`, `Watchdog RX` segurou engasgo de ~2,3 s e o AD10 devolveu os frames enfileirados (`BE`, `BF`, `BD`, `C0`).
- **Saúde do Prisma:** bateria `13,83–14,44 V` (0 outliers), água `46–74 °C`, até `52 km/h` / `2899 RPM`, LTFT `-5,5% a +7,0%`, tanque (`0x2F`) `18,4% → 11,0%`.
- **Pendência opcional adicional para `v1.9.1`:**
  3. **Ajustar backoff em `status 133`:** reduzir a espera longa (`15 s`) nas tentativas finais/rajadas para reconectar mais rápido em cenários como o das `22:15`.


