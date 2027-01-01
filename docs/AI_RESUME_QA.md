# Real résumé and AI Engineer JD: end-to-end QA

Checked on 20 December 2026 with the supplied one-page PDF and job description. The candidate's private contact details are omitted here.

## Workflow checklist

- [x] Uploaded the original PDF, verified extracted sections and links, and reviewed the exact supplied JD. Baseline local diagnostic: **55.8/100**.
- [x] Opened the AI improvement flow and generated a complete preview through the configured provider. The first live draft reached **60.3/100**, but improved only **1 of 8** local ATS simulations and left **9** original issues unresolved.
- [x] Found that the rewrite brief omitted the JD text. The endpoint now receives it as role context, with instructions to treat it as data and never turn JD requirements into candidate facts.
- [x] Added a full rebuild choice alongside focused polishing. Rebuild mode prioritizes supported AI project and design evidence and explicitly forbids unsupported API integration, deployments, fine-tuning, image tools, automation platforms, and years of professional AI experience.
- [x] Changed the second-pass condition so a draft with fewer than two improving simulations gets feedback on remaining issues. The real second run still produced only **1 of 8** improving simulations. The preview now labels this limited result clearly instead of presenting it as a strong success.
- [x] Rebuilt a one-page, single-column résumé from source facts. Rendered and inspected the page and verified the PDF text contains all roles, projects, dates, qualifications, achievements, and certifications. Uploaded the generated PDF back into the app. Local diagnostic: **60.3/100**.
- [x] Fixed year-only project headings such as `2026 | In progress` so the parser retains dated project evidence without inventing months of experience.
- [x] Completed the manual preview, Apply, ATS comparison, and Job matches screens. The ATS comparison correctly reports no change when the reviewed and approved text are identical.
- [x] Checked the Improve, ATS, and Job matches screens at a desktop viewport and a narrow mobile viewport. No horizontal overflow or visible button below 40 px was found in those screens.
- [x] Job results loaded from available sources. The first feed reported a partial refresh. Entry-level filtering now starts enabled for a résumé that explicitly says undergraduate; users can turn it off. The retest showed **9 entry-level matches from 72 India-eligible listings**, with senior and principal roles excluded.
- [x] Added a source-backed draft action that repairs PDF line wraps, normalizes headings, moves AI projects before less relevant experience, and inserts an explicit target-role label. It checks the original contact fields and numbers and excludes JD skills absent from the résumé.
- [x] Retested PDF upload, findings, skill evidence, draft preview, Apply, and ATS comparison with the same real PDF and a condensed AI Engineer JD. This separate run moved the local diagnostic **68.5 → 72.9**, improved **1 of 8** simulations, and retained **7** score gaps. The preview states which gaps need verified facts.
- [x] Fixed a JD title parser case where an opening sentence such as `AI Engineer. Build ...` was replaced by the broad `AI & Machine Learning` category. The browser preview now says `Target role: AI Engineer`.
- [x] Resolved an upload failure during QA: the old browser tab was open after its local Vite server had stopped, so the PDF parser module could not load. Restarted the dev server and verified the full upload-to-comparison flow.
- [x] Full automated suite: **105 passed**. Production build passed. Targeted parser and source-draft tests passed after the title fix.
- [x] Checked the new draft card at a narrow browser viewport: no horizontal overflow, and its primary button measured 44 px high. Restored the normal viewport and left the ATS comparison open.
- [x] Tested the supplied Groq key and account model list. GPT-OSS 20B is configured locally as the guarded, lowest-cost general text option. The first live run fabricated an award date; a later run fabricated a `Lead` role and reduced the score. Neither was applied. Added validation for exact achievement/certification statements and unexpected role/project headers, plus a UI block on regressing AI previews. See [Groq model evaluation](GROQ_MODEL_EVAL.md).

## Still open or requires candidate evidence

- [ ] **Ollama live quality benchmark:** the supplied key reached Ollama Cloud but returned HTTP 402 for `gpt-oss:20b`; a paid comparison across models requires available usage credits. The app falls back to Cloudflare AI.
- [ ] **API integration:** the source PDF does not verify API integration. The JD asks for it. Add a specific project, endpoint, integration, or deployment only if it actually happened.
- [ ] **Measured outcomes:** the source PDF gives no project results such as time saved, accuracy, throughput, users, or adoption. The app correctly leaves measured-impact checks open.
- [ ] **Experience floor:** the JD asks for 2–5 years of applied AI work; student and club work cannot be presented as that experience without proof.
- [ ] **Other JD tools:** the source does not support claims about Zapier, Make, OpenAI or Claude APIs, image generation models, fine-tuning, BOQs, SketchUp, Lumion, or Enscape.
- [ ] **Model quality:** Cloudflare's live rewrite largely rearranged existing text. The improved prompt and feedback are in place, but a stronger credited model and a human fact check are still needed to validate a consistently better automatic rebuild.
- [ ] **Scoring limits:** local ATS scores are deterministic heuristics, not actual vendor decisions. The completed résumé is clearer to read but still scores 60.3 because genuine requirements remain unsupported.
- [ ] **In-app PDF export:** the app exports résumé text and can print an audit. The finished résumé PDF for this run was generated and inspected separately.

## Final artifact checks

- [x] One A4 page, single-column reading order, selectable text, no clipped content or overlapping elements.
- [x] PDF extraction retained the contact line, roles, project titles, education, dates, CGPA, awards, and certifications.
- [x] No unsupported JD technologies or invented metrics were added.
