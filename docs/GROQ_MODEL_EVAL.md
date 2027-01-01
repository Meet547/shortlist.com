# Groq account model check

Checked with the supplied API key against Groq's `/models` and chat-completions endpoints. The key worked. It is stored only in the ignored, mode-600 local `.dev.vars` file; no key appears here or in tracked code.

## Models exposed to this account

| Model ID | Relevant use |
| --- | --- |
| `openai/gpt-oss-20b` | General text rewriting; strict JSON; selected default |
| `openai/gpt-oss-120b` | General text rewriting; strict JSON; higher price |
| `qwen/qwen3.8-27b` | General text and vision; strict JSON; higher price |
| `allam-2-7b` | Arabic-oriented text model |
| `openai/gpt-oss-safeguard-20b` | Safety classification |
| `meta-llama/llama-prompt-guard-2-22m` | Prompt-injection screening |
| `meta-llama/llama-prompt-guard-2-86m` | Prompt-injection screening |
| `whisper-large-v3` | Speech transcription |
| `whisper-large-v3-turbo` | Speech transcription |
| `canopylabs/orpheus-v1-english` | Speech synthesis |
| `canopylabs/orpheus-arabic-saudi` | Speech synthesis |

The [public model catalog](https://console.groq.com/docs/models) lists current published pricing. At this check, GPT-OSS 20B was **$0.17 input / $0.36 output per million tokens**, GPT-OSS 120B was **$0.33 / $0.71**, and Qwen 3.8 27B was **$0.80 / $4.00**. These are prices, not a quality guarantee. The account's model list can differ from the public catalog.

## Resume-specific comparison

One anonymized copy of the supplied resume was used with the same AI Engineer brief and strict `{resume:string}` schema. The first pass took 1.5 s for 20B, 1.6 s for 120B, and 6.8 s for Qwen in the API-only test. Approximate token costs from reported usage and published prices were **$0.00041**, **$0.00083**, and **$0.0061**, respectively. This is a small comparison, not a statistically reliable model benchmark.

| Model | Fact check | After ASCII formatting cleanup | Decision |
| --- | --- | --- | --- |
| GPT-OSS 20B | Retained checked numbers and role/project headers | No score regression, no simulated gain in first API-only run | Cheapest suitable default for a guarded rewrite |
| GPT-OSS 120B | Retained checked numbers and role/project headers | No diagnostic gain; one simulation declined | Optional quality experiment, not justified as default by this run |
| Qwen 3.8 27B | Omitted roles, dates and award ranks | Its higher score was misleading because the draft was incomplete | Reject for this workflow |

The first live 20B app run assigned the Brand Issue Challenge's 2026 date to the CanSat award. A later run added an unsupported `Lead` role and reduced the projected diagnostic from 72.9 to 69.5. Neither draft was applied. Validation now requires achievement and certification statements to remain intact and checks names, contact placeholders, numbers, and missing or unexpected role/project headers. The UI prevents applying an AI preview that reduces the diagnostic or any simulation result. The AI endpoint can return an explicitly labeled source-backed structural draft if the model cannot pass these checks.

One direct full-resume endpoint retest on the real PDF returned a validated draft after 37.6 seconds. Live quality varied across runs; this is why 20B is the default for *guarded, inexpensive suggestions*, not an autonomous final-resume writer.

Groq's [structured-output documentation](https://console.groq.com/docs/structured-outputs) confirms strict JSON schema support for GPT-OSS 20B, 120B, and Qwen 3.8 27B. Model output still needs factual validation because schema compliance does not prove factual accuracy.
