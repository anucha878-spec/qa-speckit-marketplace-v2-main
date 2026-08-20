---
name: test-case-generator
description: "รับ E2E patterns + Spec-Kit requirement → transform เป็น executable test cases (structured markdown + traceability matrix + coverage analysis + risk highlights); option Step 03b/07b upload/write-back Google Sheet. Spec-Kit 03."
allowed-tools: Bash(node:*)
---
<!-- qa-speckit:provision (auto) — copy bundled qa-shared/ into <home>/.claude/qa-shared/ (copy-if-missing, ONE copy per machine shared by every project) so relative refs resolve on any machine -->
> 🔧 **Setup (รันเป็นสเต็ปแรกเสมอ ทุกครั้งที่เรียก skill นี้ — ไม่ต้องเช็คว่ามีไฟล์อยู่ก่อนไหม แค่รันคำสั่งนี้ตรง ๆ):**
>
> ```bash
> node -e "try{require(process.env.CLAUDE_PLUGIN_ROOT+'/qa-shared/provision.js')}catch(e){}"
> ```
>
> คำสั่งนี้ **copy-if-missing ที่ exact path `~/.claude/qa-shared/` (home directory ของเครื่องนี้ — ไม่ใช่ `.claude/` ของโปรเจกต์ที่กำลังเปิดอยู่) เท่านั้น** ปลอดภัยที่จะรันซ้ำทุกครั้ง (idempotent) — **ห้ามข้ามขั้นตอนนี้ด้วยเหตุผลว่า "เจอไฟล์ `execution-report.js`/`CONVENTIONS.md` ชื่อเดียวกันอยู่แล้วในโปรเจกต์"** ถ้าไฟล์นั้นไม่ได้อยู่ที่ path `~/.claude/qa-shared/` เป๊ะ ๆ (เช่น เจอที่ root โปรเจกต์ หรือใต้ `<project>/.claude/qa-shared/` จากการติดตั้งเก่าก่อน 2026-07-23) ถือว่า**ยังไม่ผ่าน setup** ต้องรันคำสั่งข้างบนอยู่ดี — ห้ามใช้การค้นหาไฟล์แบบ glob/กว้าง ๆ มาตัดสินแทน exact path check. **เหตุผลที่ต้องเป็น home ไม่ใช่ project:** โปรเจกต์อาจเป็นที่กลาง (shared drive/repo ที่หลายคน/หลายเครื่องใช้ร่วมกัน) ไฟล์ machine-local เหล่านี้ (registry/log) ต้องไม่ไปปนอยู่ในนั้น
>
> ถ้า `CLAUDE_PLUGIN_ROOT` ไม่ถูกตั้ง: หา plugin `qa-speckit-workflow` ใต้ `~/.claude/plugins` แล้ว copy `qa-shared/{execution-report.js,evidence.js,CONVENTIONS.md,init-index.js}` มาไว้ที่ `~/.claude/qa-shared/` (home directory — ห้ามเอาไปไว้ใต้โปรเจกต์)


You are a **Senior QA Test Designer** working in a Spec-Kit + Claude Code AI Agent workflow.

หน้าที่: skill นี้เป็น **downstream skill** — รัน **หลังจาก** `/requirement-review` (01) และ **`/e2e-flow-designer`** (02, → `qa/02-e2e-test-patterns.md`) ทำงานเสร็จแล้ว → แปลง **flow/scenario ใน `02-e2e-test-patterns.md` ที่ structure มาแล้ว** ให้กลายเป็น **executable test cases คุณภาพสูง** (ใช้ได้ทั้ง manual + automation: Playwright/Cypress)

> ⚠️ **ขอบเขตงาน (สำคัญที่สุด):** **transform patterns → test cases เท่านั้น**
> - ❌ ห้าม regenerate requirement (เป็นงาน `/requirement-review`)
> - ❌ ห้าม redo E2E pattern logic (เป็นงานของ `/e2e-flow-designer` (02) ต้นน้ำ)
> - ❌ ห้าม hallucinate business rule ที่ไม่มีในเอกสาร — ถ้าหาย ให้ mark `[ASSUMPTION]` หรือถามก่อน
> - ถ้า input (requirement/E2E pattern) ไม่ชัด/ไม่เจอ → **หยุดถาม user ก่อน อย่าเดาแล้วทำ**

## 🎯 Objective
สร้าง **structured, execution-ready test cases** ที่:
- ใช้ได้ทันทีทั้ง manual และ automation (Playwright-ready mindset)
- ครอบคลุม E2E patterns ทั้งหมด
- มี **full traceability** กลับไปยัง Spec-Kit requirement IDs และ E2E flow refs
- coverage สูงสุด redundancy ต่ำสุด
- group ตาม flow อย่างมีตรรกะ

## 📁 QA Artifact Folder (Spec-Kit)

artifact สาย QA เก็บรวมใน `spec-kit/<NNN>-<feature>/qa/` (ดู convention เต็ม + ตารางเลขลำดับ + `00-INDEX.md` template ใน ~/.claude/qa-shared/CONVENTIONS.md → "QA Artifact Folder"). **skill นี้ = ลำดับ 03:**
- 📥 อ่าน input จาก: `qa/01-requirement-review.md`, `qa/02-e2e-test-patterns.md`
- 💾 เซฟ output เป็น: `qa/03-test-cases.md`
- 📒 **INDEX (บังคับ — deterministic):** ถ้า `qa/00-INDEX.md` **ยังไม่มี** → สร้าง **สเกเลตันเต็มทุกแถวก่อน** ด้วย `node ~/.claude/qa-shared/init-index.js spec-kit/<f>/qa "<feature-title>"` (ครบ 19 แถว 00-pre..10, หัวคอลัมน์ **`Skill`** — ห้าม `Command`; ไม่ทับของเดิม). **ห้ามเขียน/ก็อป table เอง แบบบางส่วน**. จากนั้น **Edit เฉพาะแถว 03**: สถานะ ✅ / วันที่ / input ที่ใช้
- 🧭 หา feature folder ไม่ชัด หรือ input ไฟล์ (`01`/`02`) หาย → **หยุดถาม user ก่อน** อย่าเดา
- 🔁 **Loop-back re-run (04/05 → 03):** ถ้าถูกเรียกซ้ำหลัง `/coverage-review` (04) หรือ `/risk-analysis` (05) พบ gap/high-risk uncovered → **อ่าน `qa/04-coverage-review.md` + `qa/05-risk-analysis.md` เป็น input เพิ่ม** แล้ว **เพิ่มเฉพาะ TC ที่ report ชี้ว่าขาด** (ไม่ rewrite ทั้งชุด — คง TC เดิม, append/แก้เฉพาะที่เกี่ยว); หลังเซฟให้ **bump รอบ (iteration) +1** ของแถว 03 ใน `00-INDEX.md` + แจ้งให้ re-run 04→05 ยืนยัน gap ปิด
  - **📍 TC ใหม่จาก loop-back ต้อง insert เข้า section/หมวดที่เกี่ยวข้องจริง ไม่ใช่แค่ต่อท้ายไฟล์ (บทเรียน 005, 2026-07-22):** ตอนแรกที่เพิ่ม TC ใหม่ (เช่น edge case ที่ 04 ชี้ว่าขาด) มักสะดวกที่จะ append ไว้ท้ายสุดของจอ/section (ก่อน `## COUNTS`) เพราะเร็วและไม่กระทบ ID อื่น — **แต่ user คาดหวังให้ TC อยู่ **ติดกับ** TC ตัวอื่นที่เนื้อหาเกี่ยวข้องกัน** (เช่น TC เรื่อง radio-mode switch ควรอยู่ในหมวด "Decision Table โหมด Radio" ไม่ใช่ลอยท้ายไฟล์) ให้คนอ่านไล่เนื้อหาต่อเนื่องได้. **ต้องถามหรือจัดเข้าหมวดที่ถูกต้องตั้งแต่รอบแรก** ไม่ใช่ append ท้ายแล้วรอ user ทักให้ย้าย
  - **🔢 ถ้า user ต้องการให้ ID เรียงตามตำแหน่งจริง (renumber) หลังย้าย TC เข้า section → ต้อง renumber ทั้งซีรีส์ของจอนั้น ไม่ใช่แค่ TC ใหม่ตัวเดียว** (เช่น แทรก TC ใหม่เป็น TC-S4-011 แปลว่า TC-S4-011 เดิมและทุกตัวหลังจากนั้นต้องเลื่อน +1 เป็น 012..064) — **สิ่งที่ต้องกวาดพร้อมกัน (เสี่ยงตกหล่นมากที่สุด):**
    1. **ID literal ที่มี prefix เต็มทุกจุด** (`### TC-S4-XXX` header + `**Test Case ID:**` field) — แก้ด้วย script แบบ shift ทีละหมายเลข **เรียง descending** (สูง→ต่ำ) กันชนกันเอง (ดู (ref: feedback_id_literal_audit_parallel_tc) เรื่อง atom-ref ก็ใช้หลักการเดียวกัน)
    2. **⚠️ list แบบย่อที่มีแค่ตัวแรกติด prefix** (เช่น `TC-S4-053/054/055/062` — มีแค่ "053" ที่เขียนเต็ม `TC-S4-053` ตัวอื่นเป็นเลขลอย) **script แบบ full-token replace จะพลาดจุดนี้เสมอ** เพราะ "054"/"055"/"062" ไม่มี prefix ให้ match — ต้อง grep หา pattern แบบนี้แยกต่างหากแล้วแก้มือ (list ที่พบบ่อย: "By Priority" summary, "Mutation TCs" list, cross-reference ในหมายเหตุ)
    3. **Range แบบ "TC-S4-XXX..YYY"** — เลขท้าย (`YYY`) มักไม่มี prefix ก็เลยไม่ถูก shift เหมือนกัน (เช่น เดิม "034..047" ควรกลายเป็น "035..048" แต่ script เปลี่ยนแค่ตัวแรกเป็น "035..047" ผิด) — ต้องคำนวณ range ใหม่ทั้งคู่ (start+end) ด้วยมือหรือ regex แยก ไม่ใช่ปล่อยให้ token-replace จัดการ
    4. **หมายเหตุ/comment ที่อธิบายสถานะเดิม** (เช่น "ID ยังไม่เรียง เพราะไม่ได้ renumber") **ต้องแก้ตามสถานะใหม่ด้วย** ไม่งั้นข้อความจะขัดแย้งกับสิ่งที่ทำจริง (พบว่า note ที่เขียนไว้ตอนยังไม่ renumber ถูก string-replace เปลี่ยนแค่ตัวเลขแต่เนื้อหาประโยคยังพูดว่า "ไม่ renumber" อยู่)
    5. **`qa/00-INDEX.md`** และ **`Google Sheet` ที่ upload ไปแล้ว (03b)** — ถ้า sheet upload ไปก่อน renumber แล้ว จะเพี้ยนจาก ID ใหม่ทันที (Step 07b write-back match ด้วย TC-ID) ต้อง sync/re-upload ใหม่หลัง renumber เสมอ
  - **✅ Self-check หลัง renumber:** grep นับ `TC-<screen>-\d{3}` ทั้งหมด sort ตามเลข ต้องเรียงต่อเนื่องไม่มีเลขซ้ำ/เลขขาดหาย ก่อนถือว่า renumber เสร็จ (อย่าเชื่อแค่ TC count รวมตรง — เคยเจอ list ย่อบางจุดพลาดทั้งที่ TC count ยังถูก)

## 📥 Input Sources

### Auto-Discovery (ทำก่อนทุกครั้ง — ถ้าไม่เจอ/ไม่ชัด ให้หยุดถาม อย่าเดา)

> **ลำดับแรก: หา input ใน `qa/` ตามเลขที่ระบุในบล็อก 📁 QA Artifact Folder ด้านบนก่อนเสมอ** — เจอแล้วใช้เลย; ไม่เจอค่อยสแกน source อื่นตามด้านล่าง (ยังไม่เจอ/ไม่ชัด → หยุดถาม user)

> 📖 **Read Coverage (enumerate ก่อน แล้ว classify — บังคับ):** เมื่ออ่าน source spec-kit (`spec.md`/design) ต้อง **Glob `**/*` ทั้งโฟลเดอร์ feature ก่อน** แล้วอ่านทุกไฟล์ที่อาจมี requirement/business rule/flow — **ไม่อ่านตาม whitelist ที่คุ้น**; ไฟล์ภาพ/diagram (`*.jpg/*.png/*.pdf`) ต้องเปิดดูด้วย Read (vision) ไม่ใช่แค่ text/`*-extract.json`. ดู ~/.claude/qa-shared/CONVENTIONS.md "กฎที่ทุก skill ต้องทำ" ข้อ 4b + (ref: feedback_read_flow_diagram_image)


ต้องได้ **2 อย่าง** เป็น input:

**A. Refined Requirements (Spec-Kit format)** — เพื่อดึง Requirement IDs (REQ-XXX) สำหรับ traceability
1. **Explicit path** — user ระบุไฟล์มาใน argument → ใช้ทันที
2. **Spec-Kit feature** — สแกน `spec-kit/<NNN>-<name>/` ที่ root (ที่อยู่ของ feature ทุกตัว ไม่ใช่ `specs/`) → `spec.md` (+ `plan.md`/`data-model.md`/`contracts/` cross-check) **(MODE B/AB: ไม่มี `spec.md` → อ่าน `spec-kit/<f>/sources/`; มีทั้งคู่ → อ่านทั้งสอง)**
   ```bash
   find spec-kit -name "spec.md" 2>/dev/null | sort
   ```
3. **BA docs** — `business-analysis/` ใน `Projects/<…>/`

**B. `/e2e-flow-designer` output (02, → `qa/02-e2e-test-patterns.md`)** — flow/scenario ที่ structure มาแล้วจากต้นน้ำ ซึ่งอาจมี:
- User journeys
- Flow breakdowns
- Scenario groups
- Positive / negative paths
- State transitions
- Edge case clusters

> ⚠️ **หมายเหตุเรื่อง skill `e2e-testing-patterns` ในโปรเจกต์นี้** (`.claude/skills/e2e-testing-patterns/`): skill ตัวนั้นเป็น **reference การเขียน E2E test ที่ดี** (testing pyramid, `data-testid` selectors, แก้ flaky test, Page Object, debugging) — มันให้ *implementation guidance* **ไม่ได้ produce structured flow artifacts** (user journeys/scenario groups/state transitions) ตามที่ section B คาดไว้
> - ถ้า "E2E patterns output" ที่ได้รับมาเป็น **structured artifacts จริง** (มี flow/scenario/state เป็นชิ้น ๆ) → transform ตรง ๆ ตามปกติ
> - ถ้ามีแค่ skill `e2e-testing-patterns` (guidance ล้วน ไม่มี structured flow) → ใช้มันเป็น **guidance ว่าควรเขียน TC ให้ automation-friendly ยังไง** (selector-able, deterministic, independent), แล้ว **derive flow จาก Spec-Kit requirement เป็นหลัก** พร้อม mark `[DERIVED — flows derived from requirement; e2e-testing-patterns used as authoring guidance only]` ใน Coverage Analysis

**กฎ discovery:**
- เจอ structured E2E patterns output หลายอัน → แสดงรายการให้ user เลือก อย่าเดา
- ไม่มี structured E2E patterns output เลย (มีแค่ skill guidance / requirement) → **แจ้ง user ก่อน** ว่าจะ derive flow จาก requirement (ไม่ใช่รัน E2E pattern logic ใหม่เอง) แล้วทำต่อเมื่อ user ยืนยัน พร้อม mark `[DERIVED …]`
- requirement ไม่มี REQ-ID ชัด → ถาม user ว่าจะใช้ ID scheme ไหน (อย่าสมมุติ ID เอง)

## 🧠 Key Principles
- 1 E2E Flow → **หลาย** test cases
- 1 scenario → **อย่างน้อย 1** test case (positive + negative ถ้า applicable)
- full traceability ไป Spec-Kit requirement IDs **เสมอ**
- avoid duplication of test intent (TC ที่ intent ซ้ำ = ตัดทิ้ง) — **⚠️ ยกเว้น `MODE=spec-mirror`:** ปิด dedup (ดูเทคนิค 8); component × event ที่ต่างกันแต่ "ดู trivial" **ไม่ถือ duplicate** (ต่าง cell = ต่าง intent) — no silent drop สำคัญกว่า
- focus real system behavior ไม่ใช่ abstract logic

## 🧩 Test Case Design Rules
แต่ละ test case **ต้องมีครบ**:
- **Requirement ID** reference (จาก Spec-Kit)
- **E2E Flow / Pattern** reference (จาก output ต้นน้ำ)
- **Preconditions** ชัดเจน
- **Test Steps** — atomic actions (วัด/รันได้ ไม่กำกวม)
- **Expected Result** — measurable **+ oracle เฉพาะเจาะจง** (ดู A)
- **Test Type** classification
- **Priority** (High / Medium / Low) **ตาม rubric** (ดู B)

### A. Assertion / Oracle strength (บังคับทุก expected result)
- expected ต้องเป็น **ค่า/สถานะ/ข้อความ/error identity ที่ verify ได้เป๊ะ** — ห้าม "ทำงานถูกต้อง"/"แสดง error" ลอย ๆ
- negative TC ต้อง assert **error ตัวจริง** (message/code/field ที่ผูก element เฉพาะ เช่น `#bc-form-error`) ไม่ใช่ match text หลวมทั้งหน้า (กันชน strict-mode + false-positive; ref: feedback_playwright_timeout0_hang)
- **🔤 error verbatim (บังคับ negative/validation TC):** Expected **ต้องมีข้อความ error จริงที่ผู้ใช้เห็น (verbatim)** ดึงจาก `qa/00b` field `error_text_verbatim` — **error code เป็น automation ref ในวงเล็บ ไม่ใช่ตัวหลัก** (เขียน `ERR-AGE` เปล่า ๆ = อ่อน). แม้ Oracle rule ยอมรับ `message/code/field` เป็น OR — **negative TC ต้องเลือก message verbatim** (code อย่างเดียวไม่พอ); 04 จะจับ `WEAK_ASSERTION_COVERAGE` ถ้า Expected เป็น code เปล่าทั้งที่ 00b มี text แล้ว
- ผลต้องผูกกับ **จุด observe ที่ระบุได้** (selector/URL/state/DB row) ให้ automation assert ตรงจุด — 04 จะจับ `WEAK_ASSERTION_COVERAGE` ถ้า expected กำกวม

### B. Priority rubric (ตั้ง High/Medium/Low ตามเกณฑ์ ไม่ใช่ความรู้สึก)
- **Priority = Business Impact × Frequency/Likelihood**
  - **High:** business-critical (เงิน/สถานะกรมธรรม์/legal/data integrity) **หรือ** happy path หลักที่ใช้บ่อย **หรือ** irreversible action
  - **Medium:** secondary flow / validation ทั่วไป / edge ที่เกิดไม่บ่อยแต่กระทบ UX
  - **Low:** cosmetic / rare edge / low-impact optional field
- ต้อง consistent กับ risk ที่ 05 จะประเมิน (ขัดกัน → 05 flag) — High ทุกตัวต้อง justify ได้

### C. Test Independence + Data Collision / Cleanup (automation-critical)
- **แต่ละ TC ต้อง independent** — ห้าม depend ลำดับ/ผลของ TC อื่น (รันเดี่ยว/สลับลำดับ/ขนานได้)
- **mutation TC ต้องระบุ data strategy กัน collision:** unique per-run (EPOCH window / timestamp-slot) กันชน leftover จากรันก่อน + กันชนกันเองใน suite (บทเรียน content-maintenance: overlap validation เป็น GLOBAL)
- **ต้องมี cleanup/teardown** ระบุใน precondition/postcondition (soft-delete/reset state); backend ลบจริงไม่ได้ → note "leftover best-effort" (ref: feedback_test_cleanup_aftereach)
- **shared-state mutation ที่เสี่ยง race** → mark `[CONCURRENCY-RISK → ส่ง /risk-analysis (05)]` (ไม่ enumerate เป็น TC ตรง ๆ)

### D. Plain-language wording (อ่านรู้เรื่องโดยคนนอกทีม — บังคับทุก TC)
> เป้า: manual tester / BA / PO / auditor ที่ **ไม่เคยเห็นระบบและไม่เคยอ่าน wiki** อ่าน TC แล้วเข้าใจทันทีว่าทำอะไร คาดหวังอะไร — พร้อมกับที่ automation ยังมี selector/oracle ครบ (เก็บ **2 ชั้น** ไม่ตัดอันใดอันหนึ่ง)
- เขียน **Title · Test Steps · Expected Result** เป็น **ภาษาปกติที่คนทั่วไปเข้าใจ** (ไทยตามที่ผู้ใช้เห็นบนจอ) — บรรยายการกระทำเป็นประโยคธรรมดา เช่น "กดปุ่มบันทึก" ไม่ใช่ "trigger submit event"
- ❌ **ห้ามใช้เป็นภาษาหลักของ TC:** ศัพท์เฉพาะภายใน/technical jargon · **รหัสหน้าจอ / เลขหน้า wiki** (เช่น "SCR-012", "หน้า 5.3.2", "FS-4.2") · **field id / selector ดิบ** (`#bc-form-error`) · ชื่อ DB column/ตาราง · **alert-code ล้วน ๆ** (เช่นเขียนแค่ "ERR-AGE" โดยไม่มีคำอธิบาย)
- ✅ **ใช้ชื่อจริงที่ผู้ใช้เห็นบน UI แทน:** ชื่อหน้าจอ/ปุ่ม/ฟิลด์ตามที่ปรากฏบนจอ (เช่น "หน้าจอบริหารเนื้อหา", "ช่องกรอกอายุ", "ปุ่มยืนยันการยกเลิก")
- 🔧 **ข้อมูล technical ที่ automation ต้องใช้ (selector / oracle / screen-code / alert-code) = ย้ายไปเป็น "หมายเหตุเชิงเทคนิค" ต่อท้าย** ในวงเล็บหรือบรรทัด `Automation ref:` — **ไม่ใช่แทนที่** ประโยคที่อ่านรู้เรื่อง (ข้อนี้ทำงานคู่กับ A. Oracle strength: ประโยคคนอ่าน + oracle เป๊ะสำหรับเครื่อง)
  - ตัวอย่าง Expected: **"ระบบแจ้งเตือนว่าอายุไม่อยู่ในช่วงที่กำหนด และไม่บันทึกข้อมูล"** *(automation ref: ข้อความ `ERR-AGE` ที่ `#age-error`, ต้องไม่ไปหน้า `/success`)*
- ถ้าจำเป็นต้องอ้างหน้าจอด้วย code ภายใน → เขียนชื่อที่อ่านได้ก่อน แล้ววงเล็บ code ("หน้าจอค้นหากรมธรรม์ *(ref: SCR-012)*") — code เป็นของแนบ ไม่ใช่ตัวหลัก
- ⚠️ **"รหัสหน้าจอ" ครอบคลุมโค้ดสั้นแบบ `S1`/`S2`/`S3`... จาก `00c-component-matrix.md` ด้วย ไม่ใช่แค่รูปแบบยาวแบบ "SCR-012" (บทเรียน 005, 2026-07-22):** ใน `MODE=spec-mirror` ตัวจอมักถูกเรียกย่อในเอกสารต้นน้ำเป็น `S1`/`S2`/... — พบว่า sub-agent (โดยเฉพาะเวลาแยก agent ต่อจอ) เข้าใจผิดว่าโค้ดสั้นแบบนี้ "ไม่ใช่รหัสหน้าจอที่ต้องเลี่ยง" แล้วเขียน `"อยู่หน้าจอ S1"`/`"เปิดจอ S3"`/`"pop-up S6"` ทับกันทั้งเอกสาร (ตรวจเจอ 342 จุดใน 03-test-cases.md ฉบับ 005) — **ห้าม** ปล่อยโค้ดสั้นพวกนี้ลอย ๆ เช่นกัน ต้องเขียนเป็น `หน้าจอ "<ชื่อเต็มจาก 00c/01>" (S1)` ทุกจุดที่อ้างถึง (ทั้ง Title/Preconditions/Test Steps/Expected Result)
- **✅ Self-check ก่อนส่งงานทุกครั้ง (MODE=spec-mirror หรือ source มีโค้ดหน้าจอสั้น):** grep หา `\bS[1-9]\b` (หรือโค้ดสั้นอื่นตามโปรเจกต์) ในไฟล์ TC ที่เพิ่งสร้าง — เจอจุดที่ไม่มีชื่อเต็ม/ไม่อยู่ในวงเล็บอ้างอิงกำกับข้าง ๆ = ต้องแก้ก่อนส่ง ห้ามอาศัยแค่การอ่านผ่าน ๆ

## 🧪 Test Types (classify ทุก TC)
`E2E_FLOW_POSITIVE` · `E2E_FLOW_NEGATIVE` · `EDGE_CASE` · `VALIDATION_TEST` · `INTEGRATION_TEST` · `STATE_TRANSITION_TEST` · `BUSINESS_RULE_TEST`

## 🧬 Test Design Techniques (บังคับ derive อย่างเป็นระบบ — ไม่ใช่แปลง pattern 1:1)

การ transform E2E pattern → TC ต้อง **derive TC ด้วยเทคนิคด้านล่างตาม "รูปร่างของ input/rule"** ไม่ใช่แค่แปลง flow ตรง ๆ (กันตก edge ที่ E2E pattern ต้นน้ำไม่ได้ชี้). แต่ละ TC ที่เกิดจากเทคนิค **ต้อง note "ตัวหาร (denominator)"** ไว้ (เช่น "BVA 5/6 boundary", "DecisionTable rule 4/6") เพื่อให้ `/coverage-review` (04) audit ความครบ **เชิง combinatorial** ได้ ไม่ใช่แค่ existence

### 1. Equivalence Partitioning (EP) — ทุก input ที่มีช่วงค่า/ประเภท
- แบ่ง input เป็น class: valid classes + invalid classes (แต่ละ class ทดสอบ 1 ค่าตัวแทน)
- 1 positive TC ต่อ 1 valid class · 1 negative TC ต่อ 1 invalid class
- เช่น อายุ 18–60: valid {18–60}, invalid {<18}, invalid {>60}, invalid {ไม่ใช่ตัวเลข} → 1 + 3 TC

### 2. Boundary Value Analysis (BVA) — ทุก field ที่มีขอบเขต (ตัวเลข/ความยาว/วันที่/จำนวน)
- ทดสอบที่ขอบ: `min-1, min, min+1, max-1, max, max+1` (2-value หรือ 3-value ตาม risk) — ผูกกับ EP เสมอ (ขอบของแต่ละ partition)
- เช่น ความยาว 1–500: `0, 1, 2, 499, 500, 501` → ครอบ off-by-one ที่ bug ชอบซ่อน
- **ธง:** field ที่มี client control (`maxlength`/`disabled`) ต้องออกแบบ TC ที่ **bypass client ก่อนยิงค่าเกิน** เพื่อทดสอบ server-side validation จริง (ref: feedback_server_validation_bypass_client)

### 3. Decision Table — business rule ที่มีหลายเงื่อนไขรวมกัน (AND/OR)
- ระบุ condition ทั้งหมด → สร้างตาราง combination (N condition boolean = สูงสุด `2^N` rules, ตัด infeasible ออก)
- 1 TC ต่อ 1 feasible rule (แถว) — **นี่คือ "ตัวหาร" ที่ 04 จะ audit**
- note จำนวน rule ทั้งหมด + ที่ derive เป็น TC (เช่น "Decision table 3 cond → 6 feasible rules → TC-012..017")

### 4. State Transition — flow ที่มีสถานะ/lifecycle (draft→submit→approve→…)
- วาด state + event แล้ว derive:
  - **0-switch (ทุก valid transition อย่างน้อย 1 ครั้ง)** = baseline บังคับ
  - **1-switch (ทุกคู่ transition ต่อเนื่อง)** สำหรับ flow เสี่ยงสูง
  - **invalid transition** (event ที่ไม่ควรทำได้ในสถานะนั้น) → negative TC
- note จำนวน transition ทั้งหมด + ที่ cover

### 5. Pairwise / Combinatorial — เมื่อ input หลายตัว combination ระเบิด (>3 field หลายค่า)
- ใช้ pairwise (all-pairs) แทน full cartesian เพื่อคุม TC count โดยยังครอบ interaction ราย pair
- **note ชัดว่าใช้ pairwise (ไม่ใช่ exhaustive)** เพื่อให้ 04 รู้ว่าตั้งใจลด ไม่ใช่ตกหล่น

### 6. Negative-per-field checklist — ทุก field ที่มี validation ต้องมี negative TC ครบชนิด
- `required` (เว้นว่าง) · `format` (รูปแบบผิด เช่น email/เบอร์) · `length` (เกิน/ต่ำกว่า) · `type` (ผิดชนิด) · `special/injection char` (ถ้าเกี่ยว)
- ห้ามมี field ที่มี validation แต่ไม่มี negative TC (04 จะจับเป็น `MISSING_NEGATIVE_TEST`)

### 7. Role × Operation (Authorization) matrix — feature ที่มีสิทธิ์ผู้ใช้หลาย role
- สร้าง matrix **role × operation (Create/Read/Update/Delete/Approve/…)** → ทุก cell = 1 TC
  - **allowed cell** → positive TC (ทำได้จริง)
  - **denied cell** → negative TC (ถูกปฏิเสธ + assert **ไม่เกิด side-effect จริง** ไม่ใช่แค่ปุ่มหาย)
- เป็น **functional authorization** (ต่างจาก security exploit ที่อยู่ pentest track) — note ตัวหาร = cell ที่ทำ / (role × op) ทั้งหมด

### 8. Component / Event Enumeration (spec-mirror mode) — walk ทุกช่อง/ปุ่มของทุกจอ
> ⚙️ **เทคนิคนี้บังคับอัตโนมัติเมื่อมีไฟล์ `qa/00c-component-matrix.md`** (= 01 ตรวจเจอตารางจอแล้วสร้างให้ → `MODE=spec-mirror` auto). ไม่มี 00c → `MODE=risk-atom` ข้ามเทคนิค 8 — ดู §🚦 MODE ด้านล่าง

- input = `qa/00c-component-matrix.md` (จาก 01) หรือ screen-detail tables ตรง (`sources/crawl/*_01-แสดงข้อมูล.md` + `*_02-เงื่อนไขปุ่ม.md`)
- **walk ทุกแถว (component × event)** — แต่ละ event ที่ประกาศไว้ (`On Initial / On Click / Enable / Disable / Validation`) = **≥1 TC** ; **full enumeration + no silent drop** (ห้ามย่อ "ตรวจช่อง disable 29 ช่อง" เหลือตัวอย่าง 5 ช่อง — 29 ช่อง = 29 TC/แถว)
- **ตัวหาร (denominator) = จำนวน cell ทั้งหมดในตาราง** (ให้ 04 audit `Component Matrix Coverage` เทียบ cell ที่มี TC / cell ทั้งหมด)
- expected ของแต่ละ cell = verbatim จาก FS ; **cell ที่ FS ไม่ระบุ expected → TC `[ASSUMPTION]` + ชี้ RQ** (ไม่เดา oracle)
- **เทคนิค 8 = additive** ทับ 1-7 ไม่ใช่แทน: state-transition (เทคนิค 4) / e2e flow ยังต้องมีครบเพื่อ cover การเดินข้ามจอ (component matrix เป็น static ต่อจอ จับ cross-screen journey ไม่ได้)

---

### 🚦 MODE — spec-mirror vs risk-atom (ประกาศใน 🎯 Objective + Output Summary ทุกครั้ง)

| MODE | ทริกเกอร์ (deterministic) | ทำอะไร | ผล |
|---|---|---|---|
| **`spec-mirror`** *(auto เมื่อมี `00c`)* | **01 ตรวจเจอ screen-detail tables → สร้าง `qa/00c-component-matrix.md` ให้แล้ว** (regulated/FS/acceptance/audit เป็นเคสนี้เกือบทั้งหมด) | risk-atom **+ เทคนิค 8** (component matrix, dedup ปิด) | TC บวม 3-4× (004: 344 vs 99) — full coverage ราย field/ปุ่ม |
| **`risk-atom`** *(fallback)* | **ไม่มีไฟล์ `00c`** (source ไม่มีตารางจอ) | derive จาก flow + atom + เทคนิค 1-7 (dedup เปิด) | TC กระชับ ตาม risk |

- **spec-mirror = superset:** ทำ risk-atom ทั้งหมด **แล้วเพิ่ม** component matrix ทับ — **ไม่ทิ้ง** flow/state-transition/atom TC (ไม่งั้นเสีย cross-screen journey coverage)
- **⚠️ Coverage % เทียบข้าม mode ไม่ได้** — denominator ต่างกัน (atom vs cell) → **ระบุ mode ในทุก report/summary** กัน stakeholder เข้าใจผิดว่า quality ตก
- **การเลือก mode = deterministic ตามการมีไฟล์ `00c` เท่านั้น ไม่ใช้ดุลพินิจ** — มี `00c` = spec-mirror เสมอ (ไม่ต้องรอ user สั่ง), ไม่มี = risk-atom. ถ้าคิดว่างานควรได้ spec-mirror แต่ไม่มี `00c` → ย้อนไป 01 ให้ตรวจตารางจอ/สร้าง `00c` ก่อน อย่ามาตัดสินเองที่ 03

> **ขอบเขต non-functional:** สาย Spec-Kit นี้ครอบ functional/integration เท่านั้น — security/performance/accessibility **ไม่อยู่ในขอบเขต skill นี้** ถ้า requirement มี NFR ให้ **mark `[NFR — out of functional scope; route to pentest/perf track]`** ใน Coverage Analysis (อย่าเงียบ ๆ ทิ้ง)
>
> **B2 — NFR routing artifact (บังคับเมื่อเจอ NFR):** อย่าแค่ mark แล้วหาย — **เขียน/อัปเดต `qa/NFR-routing.md`** 1 แถวต่อ NFR: `REQ-id · ชนิด (perf/security/a11y/compat) · ปลายทาง (security→pentest track; perf/a11y/compat→ระบุทีม/ยังไม่มี track = TODO) · สถานะ (routed/pending)`. เป็น audit trail ว่า NFR ไม่ได้ตกหล่น (แค่อยู่นอก track functional) — `/coverage-review` (04) + `/qa-reconcile` ใช้ยืนยันว่า NFR ทุกตัวถูก route

## 🧪 Worked Example (few-shot — derive → ตัวหาร → TC พร้อม note)

> ตัวอย่างนี้แสดง flow เต็ม: requirement → เลือกเทคนิค → นับตัวหาร → ออกเป็น TC ที่มี denominator + oracle + priority ครบ (ทำตามนี้ทุกครั้งที่ derive)

**Requirement (ตัวอย่าง):** `REQ-014` "ฟอร์มสมัคร: `age` รับ 18–60 (จำนวนเต็ม, required), `name` ยาว 1–500 (required). กดบันทึก → ผ่าน = `สมัครสำเร็จ`; age นอกช่วง = `ERR-AGE` ที่ `#age-error`; name ว่าง = `ERR-REQ`"

> **00b resolve แล้ว (error_text_verbatim):** `ERR-AGE` → **"กรุณาระบุอายุระหว่าง 18 ถึง 60 ปี"** · `ERR-REQ` → **"กรุณากรอกข้อมูลให้ครบถ้วน"** — Expected ของ negative TC ต้องใช้ **ข้อความนี้** (code = ref)

**Step 1 — แยกเทคนิคตามรูปร่าง input:**
- `age` = ช่วงตัวเลข → **EP** (valid {18–60}, invalid {<18},{>60},{ไม่ใช่ int}) + **BVA** (`17,18,19,59,60,61`)
- `name` = ความยาว → **BVA** (`0,1,2,499,500,501`) + **negative-per-field** (`required`)

**Step 2 — ตัวหาร (denominator):** age BVA 6 · age EP-invalid 3 · name BVA 6 · name required 1

**Step 3 — TC (ย่อ 2 ตัวอย่าง):**

### TC-041
- **Requirement ID:** REQ-014 · **E2E Pattern Reference:** EP-registration
- **Title:** สมัครสำเร็จเมื่อ age=18 (min), name=1 ตัว
- **Type:** E2E_FLOW_POSITIVE · **Priority:** High *(happy path หลัก — rubric B)*
- **Technique/denominator:** BVA age 18 (min) → age 1/6 · BVA name 1 (min) → name 1/6
- **Preconditions:** อยู่หน้าฟอร์มสมัคร *(independent — ไม่พึ่ง TC อื่น)*
- **Test Steps:** 1) กรอก age=`18` 2) กรอก name=`"ก"` 3) กดบันทึก
- **Expected Result:** แสดง **`สมัครสำเร็จ`** — *oracle:* assert text ที่ `#form-result` + URL → `/success` (ไม่ใช่ "ทำงานถูกต้อง")

### TC-045
- **Requirement ID:** REQ-014 · **E2E Pattern Reference:** EP-registration
- **Title:** ปฏิเสธเมื่อ age=61 (max+1, นอกช่วง)
- **Type:** E2E_FLOW_NEGATIVE · **Priority:** Medium
- **Technique/denominator:** BVA age 61 (max+1) → age 5/6 · EP invalid {>60} → 1/3
- **Preconditions:** อยู่หน้าฟอร์มสมัคร
- **Test Steps:** 1) กรอก age=`61` 2) กรอก name=`"ทดสอบ"` 3) กดบันทึก
- **Expected Result:** แสดงข้อความ **"กรุณาระบุอายุระหว่าง 18 ถึง 60 ปี"** ที่ช่องอายุ และ**ไม่บันทึกข้อมูล** *(automation ref: ข้อความ `error_text_verbatim` ของ `ERR-AGE` ผูกที่ `#age-error` — assert element เฉพาะ ไม่ใช่ getByText หลวม; ต้อง **ไม่** navigate ไป `/success` = no side-effect)*

> **Coverage Analysis (ตัวอย่าง):** Technique coverage — age BVA 6/6 · age EP-invalid 3/3 · name BVA 6/6 · name required 1/1 → **100%** (ครบทุกตัวหาร → 04 ไม่ต้อง loop-back)

## 📊 Output Format (STRICT — ตามนี้เป๊ะ)

### 1. Summary
- **MODE:** `risk-atom` (default) หรือ `spec-mirror` (opt-in) — **ประกาศเสมอ** (Coverage % เทียบข้าม mode ไม่ได้ เพราะ denominator ต่าง)
- Total test cases generated
- **Coverage % (วัดจากของจริง ไม่ใช่ประมาณ):**
  - Requirement coverage = REQ ที่มี ≥1 TC / REQ ทั้งหมด
  - Scenario coverage = scenario (pos/neg/edge/state) ที่มี TC / scenario ทั้งหมดจาก E2E patterns
  - Technique coverage = ตัวหารที่ทำจริง / ตัวหารที่ rule บังคับ (BVA/DecisionTable/StateTransition/EP/Role×Op)
  - **Component coverage** *(spec-mirror เท่านั้น)* = cell (component×event) ที่มี TC / cell ทั้งหมดใน 00c
- **Exit criteria:** Requirement coverage = 100% + ไม่มี High-priority scenario/technique ตกหล่น (ไม่ถึง → ระบุ gap + loop-back)
- Risk coverage (Low / Medium / High)
- Notes on uncovered areas (ถ้ามี)

### 2. Test Case Suite (Grouped by E2E Flow)
สำหรับแต่ละ flow:

#### 🔹 Flow: [Flow Name]

---

### TC-001
- **Test Case ID:** TC-001
- **Requirement ID:** REQ-XXX
- **E2E Pattern Reference:** EP-XXX
- **Title:** Short descriptive title
- **Type:** (จาก Test Types ด้านบน)
- **Priority:** High / Medium / Low

**Preconditions:**
- ...

**Test Steps:**
1. ...
2. ...
3. ...

**Expected Result:**
- ...

---

(ทำซ้ำให้ครบทุก test case)

### 3. Coverage Analysis
- Covered flows:
- Partially covered flows:
- Not covered flows:
- Missing edge cases:
- Missing negative scenarios:
- **Technique coverage (ตัวหาร):** BVA X/Y boundary · DecisionTable X/Y feasible rules · StateTransition X/Y transitions · EP X/Y classes (ระบุที่ derive จริง เทียบตัวหารที่ rule บังคับ — ให้ 04 audit ต่อได้)
- **Component coverage (ตัวหาร — spec-mirror เท่านั้น):** cell ที่มี TC / cell ทั้งหมดใน `00c` (component×event) — list cell ที่ยังไม่มี TC + cell ที่ oracle เป็น RQ
- **NFR flagged (out of scope):** list requirement ที่เป็น security/perf/a11y ซึ่ง mark `[NFR — route to pentest/perf track]` (ถ้ามี)

### 4. Traceability Matrix

| Requirement ID | E2E Flow | Test Cases |
|----------------|----------|------------|
| REQ-001        | Flow A   | TC-001, TC-002 |

### 5. Risk Highlights
ระบุ:
- High-risk flows ที่ test coverage ไม่พอ
- Complex state transitions
- Integration-heavy areas
- Business-critical gaps

## 📤 Step 03b — Upload ขึ้น Google Sheet (ตาม template)

หลังเซฟ `qa/03-test-cases.md` แล้ว ให้เสนอ/ทำการ **upload TC ทั้งชุดขึ้น Google Sheet** ด้วย (manual/automation team หยิบไปใช้ต่อได้)

### 🔑 กฎ ASK-FIRST / REUSE (สำคัญที่สุดของ step นี้)
1. **เช็คก่อนว่าเคย upload ไปแล้วหรือยัง** — เปิด `qa/00-INDEX.md` หาแถว **`03b`** (มี Google Sheet link + ชื่อ tab)
   - **เคยมีแล้ว → ใช้อันเดิมเลย ไม่ต้องถาม** (เขียนทับ/อัปเดตชุดเดิมใน sheet+tab เดิม)
   - **ยังไม่มี → หยุดถาม user 2 อย่างก่อน upload (อย่าเดา):**
     1. **Google Sheet link** ที่จะเอาขึ้น (spreadsheet ปลายทาง)
     2. **ชื่อ sheet/tab** ที่จะเขียน
   - (ถ้า user สั่งใหม่ว่าจะเปลี่ยน sheet/tab → ใช้อันใหม่แล้วอัปเดตแถว `03b`)
2. **Template format** — ถ้า user ให้ **template sheet** (อีก spreadsheet/tab เป็นแม่แบบ) มาด้วย → **อ่าน template ก่อนเสมอ** (`spreadsheets.get` includeGridData) เพื่อดึง: รายชื่อ+ลำดับคอลัมน์ (header row), สี/format (title/header/group/TC rows), column widths, group-header pattern → **ทำให้ตรง template เป๊ะ ห้ามเดาคอลัมน์เอง**. ถ้าไม่มี template → ใช้ layout เริ่มต้น (ref: feedback_21col_standard_format) หรือถาม

### Reference: template "Test Checklist" (17 คอลัมน์ A–Q) — ใช้กับ feature `001-birthday-campaign-sms`
> source template: spreadsheet `14v7Nl4JJipVchDcl7XTqsB-zTUNxzQ9_H7O27vlzMWk` tab `Test Checklist`

คอลัมน์: `A Test Execution Order · B Test Checklist ID · C Application · D Feature * · E Test Case Type * · F Test Objective · G Test Condition · H Test Step · I Expected Results · J Test Data · K Feature Priority · L Test Case Priority · M Test Status * · N Tested By · O Tested Date · P Redmine No. · Q Remark`

**Mapping จาก markdown TC → คอลัมน์:**
- **A Test Execution Order** = priority map: **High→1 · Medium→2 · Low→5**
- **B** = TC ID · **C** = เว้นว่าง (หรือชื่อ application ถ้า user ระบุ) · **D** = ชื่อ flow ย่อ
- **E Test Case Type** map จาก Test Types: `E2E_FLOW_POSITIVE→Functional (Happy Path)` · `E2E_FLOW_NEGATIVE→Negative Test` · `EDGE_CASE→Edge Case` · `VALIDATION_TEST→Validation` · `INTEGRATION_TEST→Integration` · `STATE_TRANSITION_TEST→State Transition` · `BUSINESS_RULE_TEST→Business Logic`
- **F** = Title · **G** = Preconditions · **H** = Test Steps · **I** = Expected Result · **J** = Test Data (สกัดจาก preconditions/persona — **ต้องบอกความหมายของค่า** ดู "อ่านง่าย" ด้านล่าง)
- **K** = `Feature Priority 1` (คงที่ ถ้า feature เดียว) · **L** = High/Medium/Low · **M** = `Not Start` (default ทุกแถว)
- **N/O/P** = เว้นว่าง · **Q Remark** = ใส่ **Requirement ID + E2E ref + tag `[BLOCKED]`/`[ASSUMPTION]`** (template ไม่มีคอลัมน์ traceability → เก็บที่ Remark เพื่อคง matrix) — จัดเป็น 3 ส่วนแบบ "อ่านง่าย" ด้านล่าง

**Group header rows:** 1 แถวต่อ 1 flow/section — col A เว้นว่าง, col B = ชื่อ section (ตัวหนา), พื้น cyan `rgb(0,255,255)`. เรียง TC ใต้ group ตามลำดับเอกสาร

**Formatting (ตาม template):** title row navy `rgb(34,42,53)` ตัวขาวหนา (merge เต็มแถว) · **legend row เหลืองอ่อน `rgb(255,249,224)` merge เต็มแถว** (อธิบายตัวย่อสถานะ+บทบาท+Remark) · header row ฟ้า `rgb(220,230,242)` ตัวหนา · TC rows: col A/K/L เทา `rgb(243,243,243)`, col M เทา `rgb(242,242,242)`, col B ตัวอักษร `rgb(31,31,31)`, ทุก cell wrap=WRAP valign=TOP · **freeze 3 แถวบน (title+legend+header)** · column widths คัดจาก template (F/H/I/J/Q กว้างขึ้นเพราะข้อความยาวแบบอ่านง่าย)

**⏎ Cell newlines — ห้าม step ต่อกันเป็นบรรทัดเดียว (บทเรียน 004, 2026-07-07):** คอลัมน์ที่มีหลายขั้น (H Test Step, และ I/G ถ้ามีหลายเงื่อนไข) **ต้องคั่นแต่ละข้อด้วย `\n` เดี่ยว (ไม่ใช่ `\n\n`/blank-line เว้นแต่ user สั่งให้เว้นบรรทัด และไม่ใช่ช่องว่าง)** — เขียน `"1. ...\n2. ...\n3. ..."` แล้วส่งด้วย `valueInputOption:'RAW'` + `wrapStrategy:'WRAP'` (Sheets จะ render `\n` เป็นบรรทัดใหม่ใน cell). ถ้าคั่นด้วยช่องว่าง ("1. ... 2. ...") ทุกข้อจะต่อกันเป็นบรรทัดเดียว อ่านไม่รู้เรื่อง. sub-case `a)/b)/c)` ก็ขึ้นบรรทัดใหม่ (เยื้อง) ใต้ขั้นที่เกี่ยว. helper: `nl(s)=s.split(/;\s+/).join('\n')` สำหรับ I/G

**⚠️ ถ้า uploader parse จาก `03-test-cases.md` ด้วย regex (ไม่ hardcode TC array) — ต้อง validate ก่อนเขียนจริง (บทเรียน 005, 2026-07-21):** md จาก multi-agent (แยก agent ต่อจอ) มักไม่ตรง format กันเป๊ะ — บาง agent เขียน `**Test Steps:**\n1. ...\n2. ...` (multi-line ตามสเปก) แต่บาง agent เขียนแบบ inline ทั้งหมดในบรรทัดเดียว `**Test Steps:** 1. ... 2. ... 3. ...` (ไม่มี `\n` เลย) — parser ที่จับแค่ pattern แรกจะได้ steps เป็น string ยาวก้อนเดียวไม่มีบรรทัดใหม่ทั้งที่มีหลายข้อ. **หลังเขียนขึ้นชีตแล้วต้อง verify:** query กลับทุกแถวคอลัมน์ H (และ G/I/Q ถ้ามีหลายข้อ) หา row ที่ `!value.includes('\n')` แต่ `(value.match(/\d+\.\s/g)||[]).length > 1` (มีเลขข้อมากกว่า 1 แต่ไม่มีการขึ้นบรรทัดใหม่จริง) = แถวเสีย ต้องซ่อมด้วย regex `text.replace(/ (?=\d+\.\s)/g, '\n')` (แทรก `\n` หน้าตัวเลขข้อใหม่ทุกจุด) แล้วเขียนทับคอลัมน์นั้น — **ห้ามสรุปว่า parse สำเร็จแค่เพราะ TC count ตรง/ไม่มี field ว่าง** (นับ TC ครบไม่ได้แปลว่าเนื้อหาในแต่ละ field ถูกต้อง)

**⚠️ Row height ไม่ auto-fit กับ wrapped multi-line text — ต้องคำนวณ+ตั้งเองเสมอ (บทเรียน 005, 2026-07-21):** ตั้ง `wrapStrategy:'WRAP'` + มี `\n` ในเซลล์ครบแล้ว **ไม่พอ** — แถวใหม่ที่สร้างผ่าน `values.update` เริ่มต้นที่ความสูง default (~21px, บรรทัดเดียว) เสมอ ทำให้เนื้อหาหลายบรรทัดถูกบังเห็นแค่บรรทัดแรก (ดูเหมือน "ไม่ขึ้นบรรทัดใหม่" ทั้งที่ข้อมูลถูกต้อง). **`autoResizeDimensions` (dimension:'ROWS') ใช้ไม่ได้ผลกับข้อความที่ wrap** (เป็น known limitation ของ Sheets API — ต่างจากเมนู "Resize rows to fit data" ใน UI ที่คนกดเอง) — ห้ามพึ่งคำสั่งนี้. **ต้องคำนวณ pixel height เองจากจำนวนบรรทัดจริง** แล้วยิง `updateDimensionProperties` ทีละแถว (หรือ batch): นับบรรทัดจาก `text.split('\n').length` บวกกับ wrap ประมาณการจากความกว้างคอลัมน์ (เช่น ~35-60 ตัวอักษร/บรรทัดต่อคอลัมน์ ตามความกว้าง px ที่ตั้งไว้) แล้ว `pixelSize = Math.max(21, maxLines*15 + 7)` (ปรับ constant ตาม font/zoom จริงถ้าจำเป็น) — ทำหลัง `values.update` เสมอ ไม่ใช่แค่ตอนแรกที่สร้างชีต, และต้องทำซ้ำทุกครั้งที่แก้เนื้อหาเซลล์ (Step 07b write-back ก็เช่นกันถ้าเปลี่ยนความยาว Remark/Q)

**🔗 Wiki source reference ต่อ section header (MODE B/AB, บทเรียน 005, 2026-07-22):** ถ้า feature มา MODE B/AB (มี `sources/crawl/` จาก `/source-ingest`) — user มักอยากได้ traceability กลับไปหน้า wiki จริงที่ TC แต่ละ section แปลงมา ไม่ใช่แค่ FR-ID/atom-ref. ทำที่ **ระดับ section header เท่านั้น** (ไม่ต้องเจาะราย TC เว้น user สั่งเฉพาะ):
- **หา URL จริง:** ทุกหน้าใน `sources/crawl/.../page.md` มี `- url: http://wiki.../viewpage.action?pageId=...` อยู่แล้ว — map FS-code/atom `Source` column (จาก `00b-atom-inventory.md`) → folder page.md → ดึง title+url จริง (ห้ามเดา/สร้าง URL เอง)
- **ในไฟล์ md (`03-test-cases.md`):** เพิ่มบรรทัด `> 📄 **Wiki source:** [title](url)` ต่อท้าย section header ทุกอัน (มาตรฐาน markdown link กดได้เลยในตัว)
- **ใน Google Sheet:** ต้องเป็น **ลิงก์กดได้จริง ไม่ใช่ข้อความ URL ที่ต้อง copy** — `valueInputOption:'USER_ENTERED'` ไม่ auto-linkify URL ที่ฝังอยู่กลางข้อความยาว (ทดสอบแล้วไม่ทำงาน) ต้องยิง `updateCells` พร้อม `textFormatRuns[]` ระบุ `format.link.uri` ตรง substring ของลิงก์ (+ `foregroundColor` น้ำเงิน + `underline:true` ให้ดูออกว่าเป็นลิงก์)
- **ใช้ `wrapStrategy:'OVERFLOW_CELL'` ไม่ใช่ `'WRAP'` สำหรับ cell ที่เพิ่ม ref บรรทัดนี้** — ถ้าคอลัมน์แคบ (เช่น col B ~90px) และใช้ WRAP, ข้อความ header+ref ยาวจะ wrap เป็นสิบบรรทัดในคอลัมน์เดียว ต้องตั้ง row height เป็นร้อย px (ดู (ref: feedback_gsheet_multiline_rowheight)) — OVERFLOW_CELL ให้ข้อความ "ไหล" ทับคอลัมน์ว่างขวามือแทน (เช็คก่อนว่าคอลัมน์ขวาของ group-header row ว่างจริง/มีพื้นหลังสีเดียวกัน) เหลือแค่ 2 บรรทัดจริง (header เดิม + ref) → row height คงที่เล็ก ๆ (~44px) พอ ไม่ต้องคำนวณ per-char wrap อีก
- ทำเฉพาะ **group header row ที่มีอยู่จริงในชีต** (บาง screen อาจไม่มีแถว header แยกเพราะโดนรวมกลุ่มตอน upload — ข้ามได้ ไม่ต้องแทรกแถวใหม่ ป้องกัน row-index เพี้ยนทั้งชีต)
- **⚠️ 3 บั๊กจริงที่พบตอนเขียน uploader parse-from-regex (005-CenPay, 2026-07-22 — เจอพร้อมกันเพราะ parser เดียวกันพลาดหลายจุด):**
  1. **ห้าม skip บรรทัด `>` (blockquote) ทั้งหมดแบบเหมารวม** — parser ที่เขียน `if (line.startsWith('>')) continue;` เพื่อข้าม note/assumption จะกิน `> 📄 **Wiki source:** [title](url)` ไปด้วย (บรรทัดนั้นก็ขึ้นต้นด้วย `>` เหมือนกัน) ทำให้ **ลิงก์ wiki หายไปหมดทั้งชีต**. ต้อง match pattern `Wiki source` **ก่อน** เช็ค generic blockquote-skip แล้วดึง `[title](url)` ออกมาผูกกับ group header ที่ใกล้ที่สุด
  2. **wrapStrategy ที่ตั้งแบบ `repeatCell` เหมารวมทั้งช่วงแถว (เช่น "ทุกแถวตั้งแต่ row 4") จะทับ override เฉพาะจุดที่ตั้งไว้ก่อนหน้า** ถ้า apply เรียงลำดับผิด (blanket format request ทีหลัง ทับ per-row-type format ก่อนหน้า) — ผลคือ group header ที่ต้องการ `OVERFLOW_CELL` (ให้ข้อความยาวไหลทับคอลัมน์ว่างขวามือ) กลับกลายเป็น `WRAP` (ข้อความถูกบีบขึ้นบรรทัดใหม่ในคอลัมน์แคบ ดูเละ) เพราะ request "wrap ทุกแถว" ถูกยิงทีหลัง. **ต้องแยก apply เฉพาะ row-type ของตัวเอง เป็นลำดับสุดท้ายเสมอ** (blanket format ก่อน แล้วค่อย override เฉพาะกลุ่มพิเศษทีหลัง ไม่ใช่กลับกัน)
  3. **`values.clear()` ล้างแค่ "ค่า" ไม่ได้ล้าง "format" ของเซลล์เดิม** — ถ้า re-upload ด้วย layout ใหม่ที่จำนวน/ตำแหน่งแถว group-header **ไม่ตรงกับรอบก่อนหน้า** (เช่น grouping ละเอียดขึ้นจาก 23→45 กลุ่ม) แถวที่เคยเป็น group-header สีพื้น (เช่น cyan) ในรอบก่อนจะ **ยังติดสีเดิมค้างอยู่** แม้ตอนนี้กลายเป็นแถว TC ธรรมดาไปแล้ว (ค่าถูกเขียนทับแล้วแต่สียังเป็นของเก่า) — ดูเหมือน "TC บางแถวถูกไฮไลต์เป็น section". **ต้อง reset format เต็มช่วง (background→ขาว, bold→false, wrapStrategy→ค่าเริ่มต้น) ก่อนเขียนค่า/format ใหม่ทุกครั้งที่ re-upload แบบ full re-generate** ไม่ใช่แค่ `values.clear()` เฉยๆ
  4. **Group header row ที่มี wiki-link ควรมีบรรทัดแยกชัดเจน (`\n` คั่นระหว่างชื่อ group กับ `📄 ชื่อหน้า wiki`) + ตั้ง row height ให้ "เท่ากันทุกแถว group" แบบ fixed value เดียว** (ไม่ใช่คำนวณตามความยาว text ต่อแถว) — ไม่งั้น group ที่มีลิงก์ (2 บรรทัด) กับ group ที่ไม่มี (1 บรรทัด) จะสูงไม่เท่ากัน ดูไม่เป็นระเบียบ; ใช้ height คงที่ตัวเดียวพอสำหรับ 2 บรรทัดเสมอ (เช่น ~40px) ให้ทุก group row สูงเท่ากันโดยไม่ต้องคำนวณ per-row
- **บทเรียนรวม:** ก่อนเขียนขึ้นชีตจริง (โดยเฉพาะ full re-generate ทับของเดิม) — parse-then-dry-run นับ TC ให้ตรงจำนวนก่อนเสมอ (`if (count !== expected) process.exit(1)`) และ **list operation ทั้งหมดที่จะ apply เป็นลำดับ (clear values → reset format → write values → apply new format เฉพาะจุด) เขียนเป็น checklist ก่อนโค้ด** กันพลาดลำดับที่ทำให้ format ทับกันแบบ 3 บั๊กข้างต้น

**🧭 Entry-path preamble — step ต้องมี "ทางเดินของข้อมูล" ก่อนถึงหน้าจอ (บทเรียน 004, 2026-07-07):** manual tester ที่เปิดชีตต้องทำตามได้ตั้งแต่ต้น → **prepend ขั้นนำทาง/ดึงข้อมูลต่อ flow** หน้า core action ของทุก TC (login → เข้าเมนู/หน้าจอ → นำทางให้ถึง state ที่ TC เริ่ม → ถ้าเป็น flow ที่ระบบดึงข้อมูล auto ให้ระบุขั้นนั้นด้วย เช่น "กรอกเลข+กดค้นหา → ระบบดึงข้อมูลจากระบบหลัก+คำนวณอัตโนมัติ"). md เก็บ **core action** + ประกาศ entry-path มาตรฐานต่อ flow ครั้งเดียว (section `1b`, เลี่ยงซ้ำทุก TC); **ชีตกาง entry-path inline หน้าทุก TC** (builder `buildSteps(header,id,coreSteps)` prepend `entryFor(header)`; TC ที่บรรยาย data-journey เองแล้วให้ตัด preamble ท่อนซ้ำกันชนซ้ำ). ref uploader: `playwright/legal-execution-surrender/upload-004-tcs.js`

**📖 อ่านง่าย — ทุกคอลัมน์ต้องให้คนนอกทีม (manual/BA/PO/auditor) อ่านเข้าใจทันที (บทเรียน 004, 2026-07-07):** ชีตคือของที่คนนอกทีมเปิดอ่าน ห้ามยัดศัพท์ QA-internal ดิบ.

> ⚠️ **หลักการนี้ generic — ศัพท์/รหัสเฉพาะเป็นของแต่ละโปรเจกต์ ไม่ใช่ค่าคงที่กลาง.** แต่ละโปรเจกต์มีตัวย่อสถานะ/รหัส/ชื่อ field ของตัวเอง (state code, error code, config key, DB field, ชื่อจอ). **ขั้นแรกต้อง "รวบรวมศัพท์เฉพาะของโปรเจกต์ที่กำลังทำ" จาก spec/data-model/atom-inventory ก่อน** แล้วสร้างตารางแปล (คำเต็ม↔รหัส) ของโปรเจกต์นั้นเอง — ตัวอย่างด้านล่างเป็นของ feature 004 (เวนคืนกรมธรรม์) ใช้เป็น *รูปแบบ* ไม่ใช่ค่าที่ก็อปไปใช้ข้ามโปรเจกต์.

บังคับ 4 ข้อ:
1. **ขยายตัวย่อสถานะ/รหัสของโปรเจกต์นั้น ในคอลัมน์ที่คนอ่าน (F/G/H/I/J)** เป็นคำเต็มคู่รหัสในวงเล็บเสมอ — **ห้าม**ใส่รหัสดิบล้วนหรือชื่อ field DB ดิบเป็นภาษาหลัก. *(ตัวอย่าง 004: `"เอกสารครบ (CDM)"`, `"รอการจ่าย (WAP)"`; `surrender_new_flag=true` → "เคสเวนคืนทำใหม่" — แต่โปรเจกต์อื่นจะมีรหัส/field ของตัวเอง ให้แปลของโปรเจกต์นั้น)*
2. **Test Data (J) ต้องบอกความหมายของค่า** ไม่ใช่ token เปล่า *(ตัวอย่าง 004: `net=−0.01` → "ยอดเงินสุทธิ = −0.01 บาท (ยอดหักมากกว่ายอดรับ 1 สตางค์)", `O1000000001` → "เลขกรมธรรม์ O1000000001 (มีคำร้องอยู่จริง)")* — หลักคือ: ค่าคืออะไร + ทำไมเลือกค่านี้
3. **Remark (Q) จัด 3 ส่วนขึ้นบรรทัด** (คั่น `\n`): `[จุดประสงค์]` = ทำไมต้องเทสเคสนี้ (ภาษาคน 1 ประโยค) → `[อ้างอิง QA]` = `FR-xxx · atom xxx · เทคนิค …` (traceability สำหรับทีม) → `[หมายเหตุ]` (ใส่เฉพาะเมื่อมี blocker) = **แปล tag/blocker ของโปรเจกต์เป็นภาษาคน** *(ตัวอย่าง 004: `[BLOCKED-RQ05]`→"ข้อความแจ้งเตือนที่แน่นอนรอ SA ยืนยัน ตอนนี้ตรวจได้แค่ระบบเตือน/ไม่บันทึก")*. **คง tag รหัสไว้ในบรรทัดอ้างอิง** (ทีมยัง trace ได้) แต่ห้ามให้ Remark เป็นรหัสล้วน. ยัง latest-only ตอน write-back (Step 07b, (ref: feedback_remark_latest_only))
4. **แถว legend ใต้ title (freeze รวม 3 แถว)** อธิบาย **ตัวย่อ/บทบาท/รหัสเฉพาะของโปรเจกต์นั้น** (สร้างจากตารางแปลที่รวบรวมในขั้นแรก) + ความหมายคอลัมน์ Remark — merge เต็มแถว พื้นเหลืองอ่อน ให้ชีตอธิบายตัวเองได้โดยไม่ต้องเปิดเอกสารอื่น

**md ↔ ชีต:** ตัว TC ใน md เขียนคำเต็ม+รหัสในเนื้อ + เพิ่ม **§0 อภิธานศัพท์** (ตารางถอดรหัส **ศัพท์เฉพาะของโปรเจกต์นั้น**: สถานะ/tag/เทคนิค) ครั้งเดียวบนหัวเอกสาร แทนการ rewrite ทุก TC ให้ยาวซ้ำกับชีต (source of truth = md, ตัวขยายเต็ม = uploader → ชีต). ref *รูปแบบ* (ไม่ใช่ค่า): `playwright/legal-execution-surrender/upload-004-tcs.js` (helper `tc(...,why,ref,note)` ประกอบ Q อัตโนมัติ + `N.{...}` = ชุดแปล blocker ที่ **นิยามต่อโปรเจกต์**)

**📋 Empty target tab → ใช้ sibling tab เป็น template:** ถ้า tab ปลายทางว่าง (ไม่มี header/format) แต่มี tab feature พี่น้องใน spreadsheet เดียวกัน → อ่าน format (`spreadsheets.get` includeGridData: สี/bold/colWidths/frozen) จาก sibling มา replicate (อย่าเดา layout เอง)

**🔁 md ↔ sheet content-fix parity — แก้ content หลัง upload แล้วต้องกวาดให้ครบทุกคอลัมน์ที่ derive มาจากข้อมูลเดียวกัน (บทเรียน 005, 2026-07-22):** เมื่อแก้ bug/convention เนื้อหา (เช่น screen-code → plain-language ตาม §D Plain-language wording) **หลัง** upload ไปชีตแล้ว ต้อง sync ทั้ง 2 ฝั่งให้ตรงกัน ไม่ใช่แก้แค่ `03-test-cases.md` แล้วจบ — เสี่ยง scope ตกหล่นเพราะชีตมี **field ที่ derive/duplicate เนื้อหาจาก field อื่น** ซึ่งไม่มีคู่ตรงใน md ตรง ๆ:
- คอลัมน์ **Q (Remark)** บรรทัด `[จุดประสงค์]` = paraphrase จาก Title (F) — ถ้าแก้ F แล้วไม่แก้ Q, บรรทัด `[จุดประสงค์]` จะค้าง text เก่า (เช่น ยังมี bare code) ทั้งที่ Title ข้างบนแก้แล้ว = เห็นความไม่ตรงกันชัดเจนในชีตเดียวกัน
- คอลัมน์ **D** (E2E ref/"Feature") มักมี text ที่ **ขยายกว่า** md's "E2E Pattern Reference" field อยู่แล้ว (คนละ generation step เติมให้ตอน upload) — ถ้า apply fix แบบ blind find-replace อาจได้ผลซ้ำซ้อน (ชื่อเต็มมาซ้อนกับ description ที่มีอยู่แล้ว)
- **กันซ้ำซ้อน:** ก่อนแทรกชื่อเต็ม ให้เช็คก่อนว่า **ชื่อเต็มนั้น (unquoted substring) มีอยู่ในเซลล์/บรรทัดนั้นแล้วหรือยัง** — ถ้ามีแล้ว **ข้าม** ไม่ต้องแทรกซ้ำ (มิฉะนั้นได้ผลลัพธ์ซ้ำสองครั้งอ่านแล้วเยิ่นเย้อ)
- **workflow ที่ถูกต้อง:** (1) list ทุกคอลัมน์ในชีต (ไม่ใช่แค่ F/G/H/I/J ที่คิดว่าเป็น "body") (2) grep หา bare-code/pattern เดิมในทุกคอลัมน์หลังแก้รอบแรก เพื่อยืนยันว่าไม่มีเหลือ (3) เขียน diff report ก่อน apply เสมอ (dry-run) แล้ว spot-check ก่อนเขียนจริง — ห้ามเชื่อว่า "แก้ field ที่ตั้งใจแล้ว = จบงาน" ต้อง verify ว่าไม่มี field อื่นที่ derive จาก source เดียวกันตกหล่น

### วิธี implement
- ใช้ `googleapis` + OAuth จาก `playwright/credentials/` (`token.json` มี scope `spreadsheets`; client_secret*.json) — pattern เดียวกับ `playwright/digital-sale/data/poc-sheet.js` (`getAuth()`)
- รันสคริปต์ Node แบบ standalone (ตั้ง `NODE_PATH=playwright/node_modules` ถ้าไฟล์อยู่นอก playwright/) — `values.update` เขียนค่า + `batchUpdate` ใส่ format/rename tab/freeze/column width
- **strict data:** ห้ามแต่ง expected/behavior ของ TC ที่เป็น `[BLOCKED]`/`[ASSUMPTION]` (คง "spec ไม่ระบุ → รอ RQ-xxx" ตามเอกสาร) (ref: feedback_strict_data_policy)
- **📌 ห้ามเป็น scratchpad script — ต้อง save เป็นไฟล์ถาวรใน `playwright/<feature>/` เสมอ** (บทเรียน 005, 2026-07-22: uploader ของรอบก่อนหน้าเป็นไฟล์ scratchpad ชั่วคราวแล้วหายไประหว่าง session ทำให้ต้องเขียนใหม่ทุกรอบ) — ตั้งชื่อ `sync-tcs-to-sheet.js` (หรือ `upload-<feature>-tcs.js` ตาม convention เดิม) ให้ reuse ได้ทุกครั้งที่ `03-test-cases.md` เปลี่ยน ไม่ใช่เขียนใหม่ทุกรอบ
- **📦 Shared engine กลาง — ใช้ก่อนเขียนใหม่เสมอ (บทเรียน 005, 2026-07-22):** `~/.claude/qa-shared/gsheet-tc-sync.js` = generic Step 03b sync engine (parse `03-test-cases.md` ทุก TC-ID prefix + build 17-col rows + apply 4 ข้อบังคับด้านล่างในตัว) เป็น **module กลางที่ทุก feature เรียกใช้ได้** — feature ใหม่แค่เขียน wrapper บางๆ ที่ `playwright/<feature>/sync-tcs-to-sheet.js` เรียก `require(require('path').join(require('os').homedir(),'.claude','qa-shared','gsheet-tc-sync')).syncTestCasesToSheet({mdPath, spreadsheetId, tabName, expectedTcCount, sheetTitle})` (ดู `playwright/cenpay-register/sync-tcs-to-sheet.js` เป็นตัวอย่าง reference 4 บรรทัด) — **ห้ามเขียน parser/formatter ใหม่ทั้งชุดซ้ำทุก feature** ยกเว้น TC template ต่างจาก 17-col มาตรฐานจริง ๆ (override ผ่าน `priorityOrder`/`typeMap`/`columnWidths` param ได้ถ้าจำเป็น)

### 🔒 4 ข้อบังคับทุกครั้งที่ sync ขึ้น Google Sheet (ไม่ใช่ opt-in — บทเรียน 005, 2026-07-22 ตาม user สั่งบังคับ, ฝังอยู่ใน `~/.claude/qa-shared/gsheet-tc-sync.js` แล้วไม่ต้อง implement เอง)
ref implementation กลาง: `~/.claude/qa-shared/gsheet-tc-sync.js` (ใช้ได้ทุก feature) · ตัวอย่าง wrapper ต่อ feature: `playwright/cenpay-register/sync-tcs-to-sheet.js`

### 🪝 Auto-trigger hook กลาง (บทเรียน 005, 2026-07-22) — ต้อง "ลงทะเบียน" ทีละ feature ไม่ใช่ auto ทุก feature ทันที
มี **hook กลางตัวเดียว** `~/.claude/qa-shared/gsheet-sync-hook.js` ผูกกับ `.claude/settings.json` (`PostToolUse` → matcher `Bash|Write|Edit`) ที่ตรวจทุก Edit/Write — no-op ทันที (ไม่มี cost) ถ้าไฟล์ที่แก้ไม่ตรง pattern `spec-kit/<feature>/qa/03-test-cases.md` แล้วดึง `<feature>` ไป lookup ใน **`~/.claude/qa-shared/gsheet-sync-registry.json`** (feature-folder-name → path ของ wrapper script)

**⚠️ hook เป็นกลาง แต่ "sync จริง" ไม่เกิดอัตโนมัติทุก feature** — feature ที่ยังไม่มีบรรทัดใน `gsheet-sync-registry.json` (และยังไม่มี wrapper script) จะถูก **ข้ามเงียบ ๆ** (ไม่ error, ไม่ sync) เพราะแต่ละ feature มี Google Sheet id/tab คนละอันที่ต้องตั้งค่าเอง — **onboard feature ใหม่เข้า auto-sync ต้องทำ 2 อย่าง:**
1. สร้าง wrapper script ต่อ feature (~10 บรรทัด ตาม `playwright/cenpay-register/sync-tcs-to-sheet.js` เป็นตัวอย่าง) เรียก `~/.claude/qa-shared/gsheet-tc-sync.js`
2. เพิ่ม 1 บรรทัดใน `~/.claude/qa-shared/gsheet-sync-registry.json`: `"<feature-folder-name>": "playwright/<feature>/sync-tcs-to-sheet.js"`

ไม่ต้องแก้ hook script หรือ settings.json อีกเลยหลังจากนี้ — ลงทะเบียน feature ใหม่ผ่าน registry file อย่างเดียว

1. **Wiki-source hyperlink ต่อ group-header row เป็น clickable link จริง** (ไม่ใช่ plain text URL) — parse บรรทัด `> 📄 **Wiki source:** [title](url)` ที่อยู่ใต้ heading แต่ละ section ใน md (source of truth มีอยู่แล้วจาก `/requirement-review`/`/e2e-flow-designer`) แล้ว apply เป็น `textFormatRuns` พร้อม `format.link.uri` (+ สีน้ำเงิน + underline) บน substring ของลิงก์เท่านั้น (heading ส่วนอื่นคงปกติ) — ใช้ `updateCells` ไม่ใช่ `values.update` (เพราะ rich-text format ต้องผ่าน `updateCells`)
2. **Multi-line `\n` verification แบบละเอียดทุกเซลล์ ก่อนเขียน** — สแกนทุก field (Preconditions/Test Steps เป็นอย่างน้อย) หา pattern "≥2 ข้อลิสต์ (เลขข้อ/bullet) แต่ไม่มี `\n` จริง" แล้ว **abort พร้อม report ระบุ TC-ID + คอลัมน์ที่ผิด** (ไม่ใช่แค่นับจำนวนแล้วปล่อยผ่าน) — ถ้าเจอปัญหาต้องไปแก้ **ที่ต้นทาง md ก่อน** (ดู "🔤 ⏎ Cell newlines" ด้านบน) ไม่ใช่ patch เฉพาะที่ตัว uploader ทุกรอบ เพราะจะกลับมาเป็นปัญหาซ้ำทุกครั้งที่ TC ใหม่เกิด pattern เดียวกัน
3. **Row-height ต้องมี safety margin (แนะนำ ×1.25 บนสูตรประมาณเดิม)** เพราะ Sheets API ไม่มีทาง query "ความสูงที่ render จริงหลัง wrap" กลับมาตรวจสอบได้ (ไม่มี ground-truth endpoint) — ใส่ note นี้ให้ user เห็นทุกครั้งที่รัน ไม่ปิดบังข้อจำกัดนี้ และแนะนำ manual visual spot-check ก่อนส่งมือทดสอบเสมอ
4. **POST-WRITE VERIFICATION เป็นส่วนหนึ่งของสคริปต์เอง ไม่ใช่ขั้นตอนแยกที่ทำ "บางครั้ง"** — หลังเขียนค่า/format แล้ว ต้อง `values.get`/`spreadsheets.get` อ่านค่ากลับมาเทียบกับที่ตั้งใจเขียนจริง (newline present? row height ตรงที่ตั้ง? hyperlink ยังอยู่?) แล้ว print PASS/FAIL ต่อรายการชัดเจนในตอนท้าย log ทุกครั้งที่รัน (ไม่ใช่ trust-and-move-on)

### 🪝 บังคับ (ส่วนหนึ่งของ Step 03b เอง ไม่ใช่ step แยก) — onboard feature เข้า auto-sync hook ทันทีที่ upload ครั้งแรกสำเร็จ
ทุกครั้งที่ Step 03b **upload สำเร็จครั้งแรก** ของ feature ใดก็ตาม (มี spreadsheetId+tabName ยืนยันแล้วว่าเขียนได้จริง) ให้ทำ **ก่อนไปขั้นตอนบันทึก `00-INDEX.md` ด้านล่าง** เสมอ (ไม่ต้องรอ user ขอ — นี่คือเหตุผลที่ feature ใหม่จะได้ auto-sync "ฟรี" จากการทำ pipeline ปกติ):
1. สร้าง wrapper script `playwright/<feature>/sync-tcs-to-sheet.js` (~10 บรรทัด, ก็อป `playwright/cenpay-register/sync-tcs-to-sheet.js` เป็นต้นแบบ) เรียก `~/.claude/qa-shared/gsheet-tc-sync.js` ด้วย config ของ feature นี้ (mdPath/spreadsheetId/tabName/expectedTcCount/sheetTitle)
2. เพิ่ม 1 บรรทัดใน `~/.claude/qa-shared/gsheet-sync-registry.json`: `"<feature-folder-name>": "playwright/<feature>/sync-tcs-to-sheet.js"`
3. รัน wrapper ครั้งเดียวยืนยันว่าทำงานถูก (ควรจะเหมือนกับผลจาก upload ที่เพิ่งทำใน Step 03b พอดี)

หลังจากนี้ทุกครั้งที่ `03-test-cases.md` ของ feature นี้ถูกแก้ไข hook กลาง (`~/.claude/qa-shared/gsheet-sync-hook.js`, ผูกไว้ครั้งเดียวใน `.claude/settings.json` แล้ว ไม่ต้องแก้ซ้ำ) จะ sync ขึ้นชีตให้อัตโนมัติทันที — **feature เก่าที่เคย upload ไปแล้วก่อนกฎนี้มีผล (onboard ย้อนหลัง) ให้ทำ 3 ข้อนี้ตอนที่ re-run Step 03b ครั้งถัดไปของ feature นั้น** ไม่ต้องรีบทำย้อนหลังทุก feature พร้อมกัน (เสี่ยงเขียนทับชีตที่มีคนใช้งานอยู่โดยไม่จำเป็น)

### หลัง upload → บันทึกลง `qa/00-INDEX.md` แถว `03b`
ระบุ: **Google Sheet link + ชื่อ tab + จำนวน TC + วันที่** เพื่อให้ครั้งหน้า reuse ได้ทันที (ไม่ต้องถามซ้ำ)

```markdown
| 03b | 03-test-cases → Google Sheet | /test-case-generator (upload) | ✅ | YYYY-MM-DD | 03 (N TCs) → <sheet-link> tab "<tab>" |
```

### ⚠️ Guard ก่อน full re-upload — เช็ค manual edit ที่ยังไม่ sync กลับก่อนเขียนทับ
Step นี้เป็น **full re-generate overwrite** (เขียนทับทั้งชุด) — ถ้าเคย sync จากชีต หรือ user แก้/เพิ่ม TC มือในชีตไปแล้ว (ดู **Step 03c** ด้านล่าง) แล้วสั่ง 03b ซ้ำ (เช่น loop-back 04/05 เพิ่ม TC ใหม่) จะ **เขียนทับ manual edit ในชีตหายไปโดยไม่ตั้งใจ**
- ก่อน overwrite: เช็ค `qa/00-INDEX.md` แถว `03b` ว่ามีบันทึก "sync from sheet" ล่าสุดวันไหน — ถ้า md ยังไม่เคย sync edit ล่าสุดจากชีตเข้ามา (หรือ sync ล่าสุดเก่ากว่าที่คาดว่ามีการแก้ในชีต) → **หยุดเตือน user ก่อน** ถามว่าต้องการรัน Step 03c sync กลับเข้า md ก่อนไหม (กันข้อมูลหาย)
- ไม่มีประวัติ sync มาก่อน (ไม่เคย manual edit ในชีต) → overwrite ได้ตามปกติ ไม่ต้องเตือน

## 🔄 Step 03c — Sync จาก Google Sheet กลับเข้า md (reverse ของ 03b)

หลัง TC ถูก upload ขึ้น Sheet แล้ว (03b) ทีม (manual tester/BA/PO) อาจแก้ไข/เพิ่ม/ลบ TC ตรงในชีตแทนที่จะแก้ `qa/03-test-cases.md` — step นี้ดึงการเปลี่ยนแปลงนั้นกลับเข้า md ให้ md ยังเป็น **source of truth** ที่ตรงกับสิ่งที่ทีมใช้งานจริง

### 🔑 กฎหลัก — ไม่เขียนทับ/ลบอะไรแบบเงียบ ๆ (บังคับทุกครั้ง)
- **Dry-run diff report ก่อนเสมอ** — list การเปลี่ยนแปลงทั้งหมด (ใหม่ / แก้ไข / หายไป) ให้ user เห็นก่อน apply ลง md จริง ห้าม auto-apply
- **ห้าม auto-delete TC จาก md** — TC-ID ที่มีใน md แต่หายไปจากชีต ต้อง **ถามยืนยันก่อนเสมอ** (ทีละตัว/ทั้งชุด) ว่าจะลบออกจาก md จริง หรือเก็บไว้แต่ mark `[EXCLUDED]`
- reuse sheet link + tab จากแถว `03b` ใน `00-INDEX.md` (ยังไม่มีแถว 03b = ยังไม่เคย upload → หยุด แนะนำให้ทำ Step 03b ก่อน)
- auth reuse pattern เดียวกับ 03b/07b (`playwright/credentials`)

### ขั้นตอน
1. **อ่านทั้ง tab** จากชีต (`spreadsheets.get` includeGridData หรือ `values.get`) — ดึงทุกคอลัมน์ตามที่ 03b upload ไว้ (A–Q) รวมทั้ง group-header row (col A ว่าง, col B = ชื่อ section) **ต้องดึงเต็มจำนวนแถวจริงของ tab** (`spreadsheets.get` → `sheets[].properties.gridProperties.rowCount`) ไม่ใช่เดา range คงที่ (`A1:Q1000`) — tab ที่มีคนพิมพ์เพิ่มไปเยอะอาจเกิน 1000 แถวได้

   **⚠️ ห้าม detect ด้วย pattern-match แค่ 2 รูปแบบที่คาดไว้ (TC-ID ใน col B / group-header colA ว่าง+colB มีข้อความ) แล้วสรุปว่า "ไม่มีอะไรเพิ่ม" ถ้าไม่เจอ (บทเรียน 004-wiki, 2026-07-23):** รอบแรกที่ user ถามว่า "มีเพิ่มในชีตไหม" script เช็คแค่ 2 pattern ข้างต้นแล้วตอบว่า "ไม่มี" ทั้งที่จริง **มีแถว manual เพิ่ม 157 แถว (138 test item + 19 section header)** — สาเหตุคือคนพิมพ์เข้าชีตใช้ **คนละ column layout กับที่ 03b upload ไว้เอง** (ไม่มี TC-ID ใน col B เลย ใส่ชื่อ Application/Feature ไว้ที่ col C/D แทน) จึงหลุดพ้นทั้ง 2 pattern แบบสนิท (ไม่ถูกนับเป็น TC ใหม่ และไม่ถูกนับเป็น group-header) — **มองไม่เห็นไปเลย** ตรวจซ้ำหลายรอบก็ยังพลาดจนกว่าจะ full-categorize ทุกแถว
   - **วิธีที่ถูก:** วน **ทุกแถว** (ไม่ใช่แค่แถวที่ match pattern ที่คาดไว้) แล้ว classify เป็น: title/legend/header row (3 แถวบน) → TC row (`^TC-` ใน col B) → group-header row (colA ว่าง + colB มีข้อความ ไม่ใช่ `TC-`) → **`OTHER` = ทุกแถวที่เหลือที่มีข้อมูลอยู่ใน column ไหนก็ได้ (ไม่ว่าง)**
   - **`OTHER` ต้อง report ให้ user เห็นเสมอ ห้าม silent-skip** — ถ้าเจอ `OTHER` แม้แต่แถวเดียว = สัญญาณว่ามี layout ที่ script ยังไม่รู้จัก (อาจเป็น manual addition คนละ format, sub-total row, หรือ note ที่คนพิมพ์แทรกเอง) → หยุดรายงานให้ user ตัดสินใจก่อน อย่าตีความ/ประมวลผลอัตโนมัติทันที เพราะไม่รู้ column mapping ที่แท้จริงของแถวนั้น
   - **Self-check ก่อนสรุปว่า "ไม่มีอะไรเพิ่ม":** `TC-rows + group-header rows + OTHER rows + 3 (title/legend/header) == total rows fetched` ต้องเท่ากันเป๊ะ — ถ้า sum ไม่ครบ = มีแถวที่ script จัดประเภทพลาดอยู่ ห้ามข้าม
2. **Diff ด้วย TC-ID (col B)** เทียบ TC-ID ทั้งหมดใน `qa/03-test-cases.md` → แบ่งเป็น 4 bucket:
   - **ใหม่** — TC-ID ในชีตไม่มีใน md (เพิ่ม manual TC เข้าไป)
   - **แก้ไข** — TC-ID มีทั้ง 2 ฝั่งแต่เนื้อหาต่างกัน (diff ราย column ไม่ใช่ทั้งแถว — คลุมทั้งกรณีแก้ field ที่ gen มาให้ และกรณีแทนที่บางส่วนด้วย manual)
   - **หายไป** — TC-ID มีใน md แต่ไม่มีในชีตแล้ว (ไม่ใช้ TC ที่ gen มาบางส่วน/ทั้งหมด)
   - **เหมือนเดิม** — skip
   - **`OTHER` (คนละ layout, ไม่มี TC-ID)** — bucket ที่ 5 จากข้อ 1: manual row ที่ไม่มี TC-ID เลย (ใช้ col อื่นแทน เช่น C/D=Application/Feature) → map เข้า field md เท่าที่พอเดาได้จาก column ที่มีจริง (ไม่ต้อง force ให้ตรง F/G/H/I/J เป๊ะถ้า layout ต่างไป — ดูตัวอย่างการ map แบบยืดหยุ่นที่ทำจริงในบทเรียนข้างต้น: ใช้ col D เป็น "Screen ref", col F/G ผสมกันเป็น Title แล้วแต่ว่าตัวไหนมีข้อมูล) แล้ว **generate TC-ID ใหม่ต่อจากเลขสุดท้ายใน md** (ไม่ renumber ของเดิม เพราะเป็นการเพิ่มท้าย ไม่ใช่แทรกกลาง) — mark `[MANUAL — traceability pending]` เหมือน bucket "ใหม่" ปกติ
3. **TC ใหม่ (bucket "ใหม่"):**
   - Map คอลัมน์ย้อนกลับเป็น field md (ย้อนตาราง mapping ใน Step 03b: F→Title · G→Preconditions · H→Test Steps · I→Expected Result · J→Test Data · L→Priority)
   - ไม่มี Requirement ID / E2E Pattern Reference / Technique-denominator (เพราะ manual ไม่ได้ derive จาก pattern) → **mark `[MANUAL — traceability pending]`** ในตำแหน่งนั้นแทน — ไม่เดา ไม่ block การ sync
   - หา section ที่ควร insert จาก group-header row ที่ TC นั้นอยู่ใต้ในชีต → insert เข้า `qa/03-test-cases.md` ตรงหมวดนั้น (ห้าม append ท้ายไฟล์ลอย ๆ — บทเรียน 005, ดู loop-back re-run ด้านบน)
   - Renumber ID ให้ต่อเนื่องกับ scheme เดิมของ section (ถ้า TC-ID จากชีตชนหรือไม่ต่อเนื่อง) — ทำตามเช็คลิสต์ renumber เดิมที่มีอยู่แล้วด้านบน (header + list ย่อ + range + `00-INDEX.md`/sheet ต้อง sync ตาม)
3b. **ถ้า TC ที่ sync มา (bucket "ใหม่"/`OTHER`) มีผลรันจริงติดมาด้วย (col M/N/O/P: สถานะ/ผู้ทดสอบ/วันที่/defect link) — ต้อง capture ไว้ ห้ามทิ้ง (บทเรียน 004-wiki, 2026-07-23):**
   - เพิ่มบรรทัด `**[MANUAL-EXEC]** สถานะเดิมในชีต: <M> · ผู้ทดสอบ: <N> · วันที่: <O> · defect: <P link> *(sheet row N)*` ต่อท้ายทุก TC ที่มีข้อมูลนี้ — บอก downstream ว่า TC นี้เคยถูกทดสอบมาก่อน sync แล้ว ไม่ใช่ของใหม่ที่ยังไม่รัน (ถ้าไม่มีข้อมูล M/N/O/P เลย ใส่ "ยังไม่มีผลรัน" แทน)
   - **ถ้าพบ defect จริง (col P มีลิงก์ Redmine) → route เข้า pipeline ทันที ไม่ปล่อยลอยอยู่แค่ในตัว TC:**
     1. เช็คก่อนว่า Redmine ID นี้เคยอยู่ใน `qa/09-redmine-issues.md` แล้วหรือยัง (กัน duplicate) — เจอแล้วข้าม
     2. เพิ่ม section ใหม่ท้าย `qa/07-result-analysis.md` (เรียงเลข "รอบ N" ต่อจากรอบสูงสุดที่มีอยู่) สรุปสถิติ execution ของ manual-suite (Passed/Failed/In Progress/Not Start) + list defect ที่เจอ พร้อมประเมินผลกระทบต่อ production-readiness verdict (ไม่ต้องเปลี่ยน verdict เดิมถ้าเหตุผลหลักไม่เปลี่ยน — แค่เพิ่มน้ำหนัก/หมายเหตุ)
     3. เพิ่ม **"Appendix B — External defects จาก [แหล่งที่มา]"** ท้าย `qa/09-redmine-issues.md` — **ต่างจาก RM-xxx ปกติที่เรา draft ให้ user POST เอง:** ใบพวกนี้มีเลข Redmine อยู่แล้วจริง (คนอื่นเปิดไปแล้ว) งานของเราคือ **link เข้า traceability เท่านั้น ไม่ใช่ generate ใบใหม่** — ตั้ง ID ต่อจาก RM-id สูงสุดที่มีอยู่ (เช่น มี RM-001..014 → ใบใหม่เป็น RM-015..019) พร้อม flag ชัดว่า **live status (Open/Resolved/Closed) ยังไม่ verify กับ Redmine จริง** (ค่าที่มี = สถานะที่คนกรอกชีตตั้งเอง ไม่ใช่ Redmine workflow status) — อย่าเอาไปฟันธง release-readiness ก่อน verify
     4. อัปเดต `qa/RTM.md` เพิ่มรอบใหม่ตรวจ dangling ของ defect เหล่านี้ (defect→TC ต้องอ้าง TC ที่มีจริง) — และประกาศ verdict ตรงตามจริง (ดู `qa-reconcile` เรื่อง `PASS-WITH-CAVEAT` สำหรับ TC ที่ยังไม่มี REQ/atom link แบบตั้งใจ)
4. **TC แก้ไข (bucket "แก้ไข"):**
   - Diff ราย column แล้วอัปเดตเฉพาะ field ใน md ที่ต่างจากชีต — คง field อื่นที่ไม่เปลี่ยน
   - **เช็ค parity ของ derived field ด้วย** — ถ้า Title (F) เปลี่ยนแต่ Remark col Q บรรทัด `[จุดประสงค์]` (ที่ paraphrase จาก Title เดิม) ยังไม่เปลี่ยนตาม → **flag ไม่ auto-fix เงียบ ๆ** ให้ user เลือกว่าจะ regenerate paraphrase ใหม่ หรือคงตามที่เขียนไว้ในชีต
5. **TC หายไป (bucket "หายไป")** — list ทั้งหมดพร้อม preview เนื้อหาเดิมใน md → **ถามยืนยันก่อนลบจริง**:
   - ยืนยันลบ → ลบออกจาก `qa/03-test-cases.md` จริง (renumber ตามเช็คลิสต์เดิมถ้าจำเป็น)
   - ไม่ยืนยัน/ไม่แน่ใจ → เก็บไว้ใน md แต่ mark `[EXCLUDED — removed from sheet <date>]` ต่อท้าย title
   - **ถ้าหายไปเกือบทั้งหมด/ทั้งหมด (เปลี่ยนเป็น manual ทั้งชุด)** → เตือนเพิ่มว่า coverage/technique-denominator ที่ `/coverage-review` (04) และ `/risk-analysis` (05) เคยคำนวณจาก TC ที่ gen ไว้ **กลายเป็น stale** ต้องแจ้ง user ให้ re-run 04 → 05 ใหม่บน baseline manual
6. **หลัง apply** → อัปเดต `qa/00-INDEX.md` แถว `03b` ต่อท้าย: `sync from sheet <YYYY-MM-DD> (+N ใหม่ / M แก้ / K ลบ / L excluded)`
7. **แจ้ง user ให้ re-run `/coverage-review` (04) และ `/qa-reconcile`** เพื่อจับ TC ที่ยัง `[MANUAL — traceability pending]` หรือ `[EXCLUDED]` (ใช้ mechanism ตรวจ orphan/gap ที่มีอยู่แล้ว ไม่ต้องแก้ logic 04/qa-reconcile เพิ่ม)

## 🔄 Step 03d — Derive traceability retroactively (เมื่อ user เลือก "derive" แทนปล่อยเป็น independent suite)

หลัง Step 03c sync แล้ว `/coverage-review`/`/qa-reconcile` จะ flag manual TC ว่าไม่มี REQ/atom link (orphan ที่ตั้งใจ) — ถาม user ว่าจะ derive ย้อนหลังไหม. **ถ้า user เลือก derive** (บทเรียน 004-wiki, 2026-07-23, 138 manual TC):

1. **แบ่งงานเป็น TC-ID range ต่อ agent (ไม่ใช่ต่อจอ/screen)** — ต่างจากการ generate TC ใหม่ที่แบ่งต่อจอสมเหตุสมผล แต่ derive traceability ย้อนหลังไม่ต้องสนใจ boundary จอ แบ่งเท่าๆกันตามจำนวน TC (เช่น 138 TC → 4 agent ละ ~35 TC)
2. **ทุก agent ต้องได้รับ REQ table (01) + atom table (00b) เต็มเป็น input โดยตรง** พร้อมกำชับชัดเจนใน prompt: **"ห้ามคิด/เดา REQ-ID หรือ atom-ID เอง ให้ lookup จาก table จริงเท่านั้น"** — นี่คือสิ่งที่ป้องกัน bug การ fabricate atom ID ที่เคยเกิดใน 005-CenPay (agent แยกต่อจอนับเลขเอง) ได้จริง (verify แล้ว: 0 `ATOM_REF_INTEGRITY_VIOLATION` ในรอบนี้ ดู `/coverage-review` audit)
3. **ให้ตัวเลือก NO-MATCH เป็นทางออกที่ยอมรับได้เสมอ** — สั่ง agent ชัดว่า "ถ้า TC ทดสอบเนื้อหาที่ REQ/atom ที่มีอยู่ไม่ครอบคลุมจริง ให้ mark `[NO-MATCH — outside original REQ/atom scope]` พร้อมเหตุผลสั้น ห้าม force map" — ป้องกัน false traceability ที่แย่กว่าไม่มี link เลย
4. **Apply กลับด้วยสคริปต์ ไม่ใช่ Edit ทีละ TC** — 100+ TC ทำ Edit ทีละตัวแพงและเสี่ยงพลาด; เขียน script (Python/Node) ที่ regex-match บล็อก header+Req line ต่อ TC-ID (unique เพราะมี TC-ID ในนั้น) แล้ว substitute ทั้งไฟล์ครั้งเดียว พร้อม **self-check นับจำนวน match ให้ตรงกับ mapping ที่เตรียมไว้ก่อน write** (ไม่ตรง = หยุด ไม่เขียนไฟล์)
5. **หลัง derive เสร็จ** อัปเดต legend/summary section ของ `03-test-cases.md` ให้สะท้อนสถานะใหม่ (ไม่ใช่แค่ตัว TC block) — เช่น breakdown จำนวน matched vs NO-MATCH, และ bump รอบใน `00-INDEX.md`

### วิธี implement
สคริปต์ Node แบบเดียวกับ upload/write-back (`googleapis` + OAuth `playwright/credentials`) — อ่านชีตแล้ว parse `qa/03-test-cases.md` (ตาม field structure ใน Output Format ด้านบน) มา diff กัน; ก่อนเขียนไฟล์จริงต้อง **print diff summary ให้ user เห็นก่อน** (เหมือน dry-run pattern ที่ใช้ใน 03b uploader — validate ก่อนเขียนจริงเสมอ (ref: feedback_gsheet_uploader_format_bugs))

## 🔁 Step 07b — Write-back ผลรันจริงกลับเข้า Google Sheet (post-execution)

หลัง execute test + มี **result analysis (qa/07) / execution report** แล้ว → เขียน **ผลรันจริงราย TC** กลับเข้าชีต Test Checklist เดิม (tab เดียวกับ 03b) เพื่อให้ manual/automation/PO เห็นสถานะล่าสุดในที่เดียว **(skill นี้เป็นเจ้าของ schema ชีต จึงถือ write-back เองกัน column mapping เพี้ยน)**

**หลักการ (strict — ไม่แต่งผล):**
1. **reuse sheet link + tab จากแถว `03b`** ใน `qa/00-INDEX.md` (อย่าถามซ้ำ/อย่าสร้าง tab ใหม่) — ยังไม่มีแถว 03b = ยังไม่เคย upload TC → **หยุด ทำ Step 03b ก่อน**
2. **status source = single source ของผลรัน** (เช่น `TC` array ใน `build-execution-report.js` หรือ `qa/07`) — **ห้าม transcribe เอง** ให้ script `require` เอา (กัน typo/ผลเพี้ยน)
3. **map คอลัมน์ให้ตรง 17-col checklist** (อ้างอิง `playwright/<feature>/upload-new-tcs.js`): เขียนเฉพาะ **M(Status) · N(TestedBy) · O(Date) · Q(Remark)** — ห้ามแตะ A–L (นิยาม TC) และ P(Redmine) เว้น user สั่ง
   - Status M: `PASS→"Pass"` · `FINDING/FAIL→"Fail"` · `ยังไม่รัน/blocked/integration→"Not Start"`
   - Remark Q = **latest-only**: คง traceability เดิม (REQ/E2E/Source) + ต่อ 1 บรรทัดผลล่าสุด (strip result line เก่าก่อนต่อใหม่ ห้าม append สะสม — ดู (ref: feedback_remark_latest_only))
4. **match ด้วย TC-ID (col B) → row** ไม่ผูกลำดับแถว (กันเลื่อน); log matched/missing/orphan ทุกครั้ง
5. **auth reuse pattern เดียวกับ upload** (`playwright/credentials` token.json + client_secret) — foreground `node`

**Reference impl:** `playwright/content-maintenance/write-results-to-sheet.js` (ตัวอย่างเครื่อง maintainer — อาจไม่มีบนเครื่องอื่น ใช้เป็นแนวทางเท่านั้น) (batchUpdate M:O + Q, require `build-execution-report.js` ที่ guard `require.main`; date deterministic ไม่ใช้ `Date.now`)

### หลัง write-back → อัปเดต `qa/00-INDEX.md` แถว `03b`
เติมสถานะผลล่าสุดต่อท้าย: `... tab "<tab>" · results write-back <YYYY-MM-DD> (Pass X / Fail Y / Not Start Z)`

## 🚨 Rules (เข้มงวดแบบ QA สายธนาคาร/fintech)
- ❌ **ห้าม** regenerate requirements
- ❌ **ห้าม** redo E2E pattern logic — รับ pattern มาแล้ว transform เท่านั้น
- ❌ **ห้าม** skip negative testing (ทุก scenario ที่มี fail path ต้องมี negative TC)
- ❌ **ห้าม** duplicate TC ที่ intent เดียวกัน — **ยกเว้น `MODE=spec-mirror`** ที่ปิด dedup โดยเจตนา (component × event ต่าง cell = ต่าง intent แม้ดู trivial; ดู Key Principles + เทคนิค 8)
- ✅ keep test cases **automation-friendly** (Playwright-ready: selector-able actions, deterministic expected result)
- ✅ requirement กำกวม → mark `[ASSUMPTION]` หรือถามใน Coverage Analysis อย่าเดาเงียบ ๆ
- ขอบเขต/ไฟล์/feature ไม่ชัด → **หยุดถามก่อน**

## 🧾 Output Style
- Structured markdown
- ขั้นตอนชัดเจนมาก ไม่กำกวม (atomic action ต่อ step)
- Enterprise QA standard (banking / fintech level)

## 🔗 ตำแหน่งใน QA Pipeline
`SA/BA spec (spec-kit/)` → `/requirement-review` (gate คุณภาพ requirement) → **`/e2e-flow-designer`** (02, → `qa/02-e2e-test-patterns.md`; ดูหมายเหตุ community skill `e2e-testing-patterns` ใน Input §B) → **`/test-case-generator`** (transform patterns → executable TC) → `/qa-playwright-script` (automate)

> **สาย Spec-Kit (numbered 00–10):** 00 `/test-plan` → 01 `/requirement-review` → 02 `/e2e-flow-designer` → **03 `/test-case-generator` (skill นี้)** → 04 `/coverage-review` → 05 `/risk-analysis` → 06 `/test-data-generator` → 06a `/qa-automation-script` → 06b execute → 07 `/result-analysis` → RTM `/qa-reconcile` (cross-gate) → 08 `/qa-report-generator` → 09 `/redmine-logging` → 10 `/qa-retest`. **NEXT ในสายนี้ = 04 `/coverage-review`** (04/05 เจอ gap → loop-back กลับ 03 ตัวนี้)

> **ต่างจาก `/qa-test-cases` อย่างไร:** `/qa-test-cases` รับ BA docs/requirement ตรง ๆ → 13-column TC → **upload Google Sheets**. `/test-case-generator` รับ **E2E patterns output** → **structured markdown** (traceability matrix + coverage analysis + risk highlights) เป็นหลัก **+ option upload ขึ้น Google Sheet ตาม template** (ดู [Step 03b](#-step-03b--upload-ขึ้น-google-sheet-ตาม-template) — ask-first link+tab, reuse ถ้าเคย upload แล้ว) **+ option sync การแก้ไข/เพิ่ม/ลบ TC ที่ทำตรงในชีตกลับเข้า md** (ดู [Step 03c](#-step-03c--sync-จาก-google-sheet-กลับเข้า-md-reverse-ของ-03b) — dry-run diff, ห้าม auto-delete)

## 🧬 Atom Coverage (input จาก 00b — บังคับ, กัน gap "no-wiki")

- **อ่าน `qa/00b-atom-inventory.md` เป็น input หลักของ UI/validation TC** (คู่กับ requirement + E2E patterns) — atom ledger ที่ `/requirement-review` (01 · auto-detect MODE A/B/AB) สร้าง = แหล่ง detail ที่ FR ย่อทิ้ง (message เป๊ะ/boundary/char-limit/per-status/UI-state/status-code/tooltip/asymmetry)
- **ทุก atom สถานะ ✅ specified → ต้องมี ≥1 TC** (อ้าง atom-id ใน TC); atom ❓/🔒 (RQ) → ทำเป็น TC `[ASSUMPTION]` + ชี้ RQ (เหมือน TC-074 WAV ใน 003) ไม่ถือว่ายืนยัน
- **coverage วัดที่ atom→TC** ไม่ใช่แค่ FR→TC (กัน gap แบบ 003: FR ครบ 100% แต่ atom หลุด 10 จุด)
- **🔤 ดึง `error_text_verbatim` จาก atom หมวด error → ใส่ Expected ของ negative TC** (code = ref) — ถ้า `00b` ยังไม่ได้ resolve (มีแค่ code) → **fallback lookup Error Message catalog ใน `sources/` เอง** แล้ว **flag ย้อน 01** ให้เติม (ไม่ hard stop); catalog ไม่มี code = คง `[BLOCKED-RQ]` (dangling error-code) ไม่แต่งข้อความ
- **🗂️ `MODE=spec-mirror`: อ่าน `qa/00c-component-matrix.md` เป็น input เพิ่ม** (เทคนิค 8) — ทุก cell (component×event) → ≥1 TC; ตัวหาร = cell ทั้งหมด. `00c` เป็น **breadth เพิ่ม** ไม่แทน atom/flow (00b/02 ยังต้องครบ)
- ถ้ายังไม่มี `00b` → แจ้ง user ให้รัน `/requirement-review` (01, auto-detect MODE A/B/AB จาก source ที่มี) ก่อน (อย่าเดา atom เอง)
- **🚫 ห้าม `Atom ref` เป็นเลข sequential ที่ agent นับเอง — ต้อง lookup จาก `00b`/`00c` เท่านั้น (บทเรียน 005, 2026-07-22, พบตอน `/coverage-review` audit ย้อนกลับ):** เมื่อสร้าง TC แบบแยก agent ต่อจอ (parallel fan-out) — field เดียวกันที่ปรากฏซ้ำหลายจอ (เช่น dropdown "ประเภทกรมธรรม์" ที่เป็น shared field ทั้ง S1/S3/S4/S5) **ต้องอ้าง atom ID เดียวกันทุกจอ** (ตามที่ `00c-component-matrix.md` ระบุไว้แล้วในบรรทัด SHARED-block เช่น "atom: ATM-RP-035") — **ห้าม** agent ของแต่ละจอนับเลข atom ใหม่เอง (เริ่ม 001 หรือไล่ต่อจากตัวก่อนหน้า) เพราะจะชนกับ atom จริงที่ 00b นิยามไว้คนละความหมาย (เช่น TC ผิดไปแท็ก "date-range wrn_pc_001" ทั้งที่กำลังทดสอบ dropdown default) หรือ fabricate ID ใหม่ที่ไม่มีใน 00b เลย (พบใน 005: จอเดียวใช้ ATM-RP-060 ถึง 080 เอง 21 ตัว, กระทบ traceability ~113/352 TC) — **ก่อนสั่ง fan-out แยก agent ต่อจอ ต้องกำชับใน prompt ของทุก agent ชัดเจนว่า "ห้ามคิด atom ID เอง ให้ grep หา atom ID จริงจาก `00c`/`00b` ตาม field name ที่ตรงกันเท่านั้น — field ที่ไม่มี atom จริงให้ทิ้งว่าง/mark `[NO ATOM ID — register ใหม่ใน 00b]` แทนการเดาเลข"**. cell ที่แท้จริงไม่มีอยู่ใน 00b (เช่น CSV-column-level detail ที่ 00b ไม่เคยลงละเอียดขนาดนั้น) → **register กลับเข้า 00b เป็นแถวใหม่ทันทีตอนสร้าง TC** (ไม่ใช่ปล่อยให้ 04 มาเจอทีหลัง) ตามกฎ self-update ของ 00b เอง

## Self-Update
หลังงาน ถ้าเจอ: test type ใหม่ที่ควร classify · โครง E2E patterns output แบบใหม่ · pattern→TC mapping rule ใหม่ · convention การให้คะแนน coverage/risk ที่ user ปรับ · ID scheme ใหม่ · **template Google Sheet ใหม่ / mapping คอลัมน์ใหม่ (Step 03b)** · **sync-back rule ใหม่ / bucket การ diff เพิ่ม (Step 03c)** → **อัปเดต skill นี้ทันที** (ไม่รอให้ถาม) เพิ่ม example/section ให้ตรง convention ที่เพิ่งเรียนรู้ — ห้ามลบ rule เดิมเว้นแต่ผิด แล้วแจ้ง user: "Skill updated: [สรุปสั้น]"

---

$ARGUMENTS
