# AdWatch: Load Anomaly Detector — Detecção de AdBlock baseada em comportamento de rede

Sistema de detecção de bloqueadores de anúncios baseado em análise real de carregamento de scripts e comportamento do navegador.

---

## Sobre o projeto

O **AdWatch** foi desenvolvido inicialmente para uso próprio em um projeto real, com foco em contornar limitações dos métodos tradicionais de detecção de AdBlock.

Este repositório foi tornado público para estudo, adaptação e melhorias pela comunidade.

O objetivo não é ser uma solução universal pronta, mas sim uma base sólida que pode ser ajustada conforme o contexto de cada aplicação.

---

## Como funciona

O sistema não depende apenas de verificar se um script específico foi bloqueado.

Ele executa múltiplos testes e analisa o comportamento da rede:

- Testa scripts populares (CDNs, trackers, analytics)
- Detecta falhas de carregamento (ex: `ERR_BLOCKED_BY_CLIENT`)
- Avalia scripts presentes na própria página
- Usa um sistema de pontuação (score)
- Combina múltiplos sinais antes de tomar decisão

---

## Lógica de detecção

Cada recurso testado possui um peso:

| Tipo      | Peso |
|----------|------|
| CDN      | 10   |
| Tracker  | 12   |
| Ads      | 18   |

Falhas acumulam pontuação.

A detecção só ocorre quando o score ultrapassa um limite configurado.

---

## Exemplo de resultado

```json
{
  "blocked": true,
  "score": 42,
  "fails": [...],
  "ok": [...]
}
```

---

## Instalação

### 1. Adicione o script

```html
<script src="/js/adwatch-anomaly-detector.js"></script>
```

---

### 2. Adicione o container do modal

```html
<div id="antiAdBlock"></div>
```

---

### 3. Configuração (opcional)

No topo do script:

```js
var CONFIG = {
    ENABLE_POPULAR_TESTS: true,
    ENABLE_PAGE_SCAN: true,
    LOOP: true,
    INTERVAL: 20000,
    SCORE_LIMIT: 30
};
```

---

## Funcionalidades

- Detecção baseada em comportamento real de rede
- Sistema de score para reduzir falso positivo
- Compatível com diferentes tipos de bloqueadores
- Funciona sem backend
- Extração automática de scripts da página
- Modal personalizável
- Suporte a execução contínua (loop)

---

## Considerações importantes

- Falhas de rede podem ocorrer sem relação com AdBlock
- Nem todo erro significa bloqueio intencional
- O sistema usa múltiplos testes para reduzir erros, mas não elimina 100% dos falsos positivos
- Recomenda-se sempre informar o usuário antes de bloquear acesso

---

## Limitações

- Dependente do comportamento do navegador
- Pode variar entre extensões e versões de bloqueadores
- Pode ser afetado por conexões instáveis ou DNS

---

## Objetivo

Criar uma abordagem mais realista de detecção, baseada no comportamento de execução e não apenas em listas estáticas de bloqueio.

---

## Aviso

Este projeto foi desenvolvido para uso específico em um ambiente real.

Apesar de estar público:

- Não foi projetado como solução plug-and-play universal
- Pode exigir ajustes dependendo do site
- Use por sua conta e adapte conforme necessário

---

## Contribuição

Contribuições são bem-vindas.

Sinta-se livre para abrir issues ou pull requests com melhorias.

---

## Licença

MIT License
