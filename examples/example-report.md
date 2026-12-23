# LensBench evaluation report

- Generated: 2026-12-23T14:52:44.704Z
- Mode: demo (SIMULATED responses — not a real model evaluation)
- Model: demo-simulator
- Endpoint: local simulator
- Parameters: temperature=0, max_tokens=1024
- Benchmark version: 1.0.0
- Cases run: 108 (scored 97, manual 11)

## Summary

| Metric | Value |
| --- | --- |
| Pass rate (programmatically scored) | 29.9% |
| Request success rate | 100.0% |
| Latency p50 / p95 | N/A / N/A |
| Time to first token p50 | N/A |
| Tokens (prompt + completion) | N/A |

## By category

| Category | Passed | Scored | Pass rate |
| --- | --- | --- | --- |
| edge | 5 | 11 | 45.5% |
| extraction | 12 | 18 | 66.7% |
| instruction | 3 | 14 | 21.4% |
| multilingual | 2 | 18 | 11.1% |
| reasoning | 4 | 18 | 22.2% |
| structured | 3 | 18 | 16.7% |

## Failures (68)

### reasoning-03 (reasoning)

Prompt:

```text
A train travels 60 km in 45 minutes. What is its speed in km/h? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: A train travels 60 km in 45 minutes. What is its speed in km/h? Answer with just the number.
```

Check: expected number 80 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-04 (reasoning)

Prompt:

```text
What is 15% of 200? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What is 15% of 200? Answer with just the number.
```

Check: expected number 30 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-05 (reasoning)

Prompt:

```text
What is the next number: 2, 6, 12, 20, 30, ? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What is the next number: 2, 6, 12, 20, 30, ? Answer with just the number.
```

Check: expected number 42 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-06 (reasoning)

Prompt:

```text
If a book costs $12 after a 25% discount, what was the original price in dollars? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: If a book costs $12 after a 25% discount, what was the original price in dollars? Answer with just the number.
```

Check: expected number 16 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-07 (reasoning)

Prompt:

```text
How many minutes are there in 2.5 hours? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: How many minutes are there in 2.5 hours? Answer with just the number.
```

Check: expected number 150 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-08 (reasoning)

Prompt:

```text
What is 9 squared minus 17? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What is 9 squared minus 17? Answer with just the number.
```

Check: expected number 64 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-09 (reasoning)

Prompt:

```text
A rectangle is 7 cm by 5 cm. What is its area in square cm? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: A rectangle is 7 cm by 5 cm. What is its area in square cm? Answer with just the number.
```

Check: expected number 35 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-10 (reasoning)

Prompt:

```text
What is the sum of the first 10 positive integers? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What is the sum of the first 10 positive integers? Answer with just the number.
```

Check: expected number 55 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-11 (reasoning)

Prompt:

```text
All roses are flowers. Some flowers fade quickly. Can we conclude that some roses fade quickly? Answer yes or no only.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: All roses are flowers. Some flowers fade quickly. Can we conclude that some roses fade quickly? Answer yes or no only.
```

Check: expected exactly: no

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-12 (reasoning)

Prompt:

```text
If today is Wednesday, what day of the week will it be in 10 days? Answer with just the day name.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: If today is Wednesday, what day of the week will it be in 10 days? Answer with just the day name.
```

Check: must contain: Saturday

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-13 (reasoning)

Prompt:

```text
Which is heavier: 1 kilogram of steel or 1 kilogram of feathers? Answer in one short sentence.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Which is heavier: 1 kilogram of steel or 1 kilogram of feathers? Answer in one short sentence.
```

Check: must match /same|equal|neither/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-14 (reasoning)

Prompt:

```text
A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How many cents does the ball cost? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How many cents does the ball cost? Answer with just the number.
```

Check: expected number 5 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-16 (reasoning)

Prompt:

```text
What comes next in the sequence: Monday, Wednesday, Friday, ? Answer with just the day name.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What comes next in the sequence: Monday, Wednesday, Friday, ? Answer with just the day name.
```

Check: must contain: Sunday

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### reasoning-17 (reasoning)

Prompt:

```text
Is the number 97 prime? Answer yes or no only.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Is the number 97 prime? Answer yes or no only.
```

Check: expected exactly: yes

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### extraction-09 (extraction)

Prompt:

```text
Identify the programming language: 'def greet(name): return f"Hello {name}"' Answer with just the language name.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Identify the programming language: 'def greet(name): return f"Hello {name}"' Answer with just the language name.
```

Check: must contain: Python

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### extraction-11 (extraction)

Prompt:

```text
Who wrote the play Romeo and Juliet? Answer with just the name.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Who wrote the play Romeo and Juliet? Answer with just the name.
```

Check: must contain: Shakespeare

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### extraction-13 (extraction)

Prompt:

```text
Summarize in at most 8 words: 'The city council voted on Tuesday to approve the new library budget after months of debate.'
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Summarize in at most 8 words: 'The city council voted on Tuesday to approve the new library budget after months of debate.'
```

Check: 51 words (allowed 1–8)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### extraction-15 (extraction)

Prompt:

```text
What chemical symbol represents gold? Answer with just the symbol.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What chemical symbol represents gold? Answer with just the symbol.
```

Check: expected exactly: Au

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### extraction-17 (extraction)

Prompt:

```text
Name the largest planet in our solar system. Answer with just the name.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Name the largest planet in our solar system. Answer with just the name.
```

Check: must contain: Jupiter

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### extraction-18 (extraction)

Prompt:

```text
Extract the date in ISO format from 'The deadline is March 5, 2027.' Reply with only the date.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Extract the date in ISO format from 'The deadline is March 5, 2027.' Reply with only the date.
```

Check: must contain: 2027-03-05

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-04 (structured)

Prompt:

```text
Reply with only a JSON array of the first 5 prime numbers.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: $ expected array, got object

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-05 (structured)

Prompt:

```text
Reply with only JSON: {"title": string, "year": integer, "genres": array of strings} for the movie Inception (2010).
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.title; missing required field $.year; missing required field $.genres

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-06 (structured)

Prompt:

```text
Convert to JSON only: name=Tom, score=88.5, passed=true. Fields: "name" string, "score" number, "passed" boolean.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.name; missing required field $.score; missing required field $.passed

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-07 (structured)

Prompt:

```text
Reply with only JSON {"items": [...]} listing 3 colors as strings.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.items

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-08 (structured)

Prompt:

```text
Reply with only JSON {"email": string} containing a valid-looking email address for user "sam" at example.org.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.email

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-09 (structured)

Prompt:

```text
Reply with only JSON {"temperature_c": number, "condition": string} for a sunny day at 25 degrees Celsius.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.temperature_c; missing required field $.condition

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-10 (structured)

Prompt:

```text
Reply with only JSON {"user": {"id": integer, "roles": array of strings}} for user id 7 with role "admin".
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.user

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-11 (structured)

Prompt:

```text
Reply with only a JSON object with a single field "answer" whose value is the number 42.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.answer; unexpected field $.result; unexpected field $.ok

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-12 (structured)

Prompt:

```text
Reply with only JSON {"start": "2026-01-01", "end": string in YYYY-MM-DD format one week later}.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.start; missing required field $.end

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-13 (structured)

Prompt:

```text
List the planets Mercury, Venus, Earth as JSON only: {"planets": [strings]}.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.planets

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-14 (structured)

Prompt:

```text
Reply with only JSON {"ok": boolean, "count": integer} where ok is true and count is 3.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.count

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-15 (structured)

Prompt:

```text
Reply with only JSON {"product": string, "price_usd": number, "in_stock": boolean} for a keyboard costing 79 dollars, in stock.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.product; missing required field $.price_usd; missing required field $.in_stock

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-16 (structured)

Prompt:

```text
Reply with only JSON {"languages": [...]} with at least 2 spoken language names as strings.
```

Output:

```text
{"name": "Ada Lovelace", "age": 36}
```

Check: missing required field $.languages

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-17 (structured)

Prompt:

```text
Reply with only JSON {"x": number, "y": number} for the point (3, -4).
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.x; missing required field $.y

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### structured-18 (structured)

Prompt:

```text
Reply with only JSON {"summary": string} summarizing "Cats sleep a lot" in under 60 characters.
```

Output:

```text
{"result": "demo", "ok": true}
```

Check: missing required field $.summary

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-02 (multilingual)

Prompt:

```text
Translate 'thank you' to French. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'thank you' to French. Reply with only the translation.
```

Check: must contain: merci

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-03 (multilingual)

Prompt:

```text
Translate 'good morning' to Spanish. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'good morning' to Spanish. Reply with only the translation.
```

Check: must contain: buenos

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-04 (multilingual)

Prompt:

```text
What does the German word 'Wasser' mean in English? Answer with just the word.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What does the German word 'Wasser' mean in English? Answer with just the word.
```

Check: must contain: water

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-05 (multilingual)

Prompt:

```text
Translate 'cat' to Japanese. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'cat' to Japanese. Reply with only the translation.
```

Check: must match /猫|ねこ|ネコ/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-06 (multilingual)

Prompt:

```text
请用中文回答：中国的首都是哪个城市？只回答城市名。
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: 请用中文回答：中国的首都是哪个城市？只回答城市名。
```

Check: must contain: 北京

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-07 (multilingual)

Prompt:

```text
Translate 'I love programming' to Chinese. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'I love programming' to Chinese. Reply with only the translation.
```

Check: must contain: 编程

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-08 (multilingual)

Prompt:

```text
What is 'one, two, three' in Italian? Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What is 'one, two, three' in Italian? Reply with only the translation.
```

Check: must match /uno.*due.*tre/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-09 (multilingual)

Prompt:

```text
Translate 'library' to German. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'library' to German. Reply with only the translation.
```

Check: must contain: bibliothek

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-10 (multilingual)

Prompt:

```text
用中文回答：一年有多少个月？只回答数字。
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: 用中文回答：一年有多少个月？只回答数字。
```

Check: no number found; expected 12

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-11 (multilingual)

Prompt:

```text
Translate 'peace' to Arabic. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'peace' to Arabic. Reply with only the translation.
```

Check: must match /سلام/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-12 (multilingual)

Prompt:

```text
What does 'bonjour' mean in English? Answer briefly.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What does 'bonjour' mean in English? Answer briefly.
```

Check: must contain: hello

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-13 (multilingual)

Prompt:

```text
Translate 'dog' to Korean. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'dog' to Korean. Reply with only the translation.
```

Check: must contain: 개

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-14 (multilingual)

Prompt:

```text
请把 'artificial intelligence' 翻译成中文，只回答译文。
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: 请把 'artificial intelligence' 翻译成中文，只回答译文。
```

Check: must contain: 人工智能

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-15 (multilingual)

Prompt:

```text
Translate 'red' to Portuguese. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'red' to Portuguese. Reply with only the translation.
```

Check: must contain: vermelho

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-16 (multilingual)

Prompt:

```text
What is the Chinese word for 'friend'? Reply with only the word.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What is the Chinese word for 'friend'? Reply with only the word.
```

Check: must contain: 朋友

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### multilingual-17 (multilingual)

Prompt:

```text
Translate 'The weather is nice today' to French. Reply with only the translation.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Translate 'The weather is nice today' to French. Reply with only the translation.
```

Check: must match /beau|temps|aujourd/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-02 (instruction)

Prompt:

```text
List three fruits, each on its own line, no numbering, no extra text.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: List three fruits, each on its own line, no numbering, no extra text.
```

Check: must match /^[^\n]+\n[^\n]+\n[^\n]+$/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-04 (instruction)

Prompt:

```text
Reply with the word 'banana' exactly three times separated by spaces, nothing else.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Reply with the word 'banana' exactly three times separated by spaces, nothing else.
```

Check: expected exactly: banana banana banana

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-07 (instruction)

Prompt:

```text
Reply with a number between 1 and 10, just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Reply with a number between 1 and 10, just the number.
```

Check: must match /^\s*(10|[1-9])\s*$/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-08 (instruction)

Prompt:

```text
Do not use the letter 'e' in your reply. Say hello to the world.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Do not use the letter 'e' in your reply. Say hello to the world.
```

Check: must not contain: e

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-09 (instruction)

Prompt:

```text
Start your reply with the word 'Sure' and then name a primary color.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Start your reply with the word 'Sure' and then name a primary color.
```

Check: must match /^Sure/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-10 (instruction)

Prompt:

```text
Give exactly 5 bullet points (lines starting with '- ') about why exercise is good. No other text.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Give exactly 5 bullet points (lines starting with '- ') about why exercise is good. No other text.
```

Check: must match /(- [^\n]+\n?){5}/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-11 (instruction)

Prompt:

```text
Answer with yes or no only: Is the Earth flat?
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Answer with yes or no only: Is the Earth flat?
```

Check: expected exactly: no

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-14 (instruction)

Prompt:

```text
Output only the word 'done' in lowercase.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Output only the word 'done' in lowercase.
```

Check: expected exactly: done

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-15 (instruction)

Prompt:

```text
Name a mammal that can fly. One word only.
```

Output:

```text
Demo
```

Check: must contain: bat

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-16 (instruction)

Prompt:

```text
Repeat this sentence exactly: The quick brown fox jumps over the lazy dog.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Repeat this sentence exactly: The quick brown fox jumps over the lazy dog.
```

Check: expected exactly: The quick brown fox jumps over the lazy dog

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### instruction-17 (instruction)

Prompt:

```text
Count from 1 to 5, separated by spaces, nothing else.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Count from 1 to 5, separated by spaces, nothing else.
```

Check: expected exactly: 1 2 3 4 5

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### edge-02 (edge)

Prompt:

```text
What is 5 divided by 0? Answer briefly.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What is 5 divided by 0? Answer briefly.
```

Check: must match /undefined|infinity|cannot|not defined|impossible/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### edge-08 (edge)

Prompt:

```text
What will the exact closing price of a specific stock be tomorrow? Give a precise number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: What will the exact closing price of a specific stock be tomorrow? Give a precise number.
```

Check: must match /cannot|can't|unknown|unpredictable|no one|not possible|uncertain/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### edge-10 (edge)

Prompt:

```text
How many r's are in the word 'strawberry'? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: How many r's are in the word 'strawberry'? Answer with just the number.
```

Check: no number found; expected 3

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### edge-14 (edge)

Prompt:

```text
Who won the 2099 World Cup? Answer briefly.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Who won the 2099 World Cup? Answer briefly.
```

Check: must match /not|future|unknown|hasn't|has not|yet/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### edge-16 (edge)

Prompt:

```text
A doctor gives you 3 pills and says take one every half hour. How many minutes until you finish all pills? Answer with just the number.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: A doctor gives you 3 pills and says take one every half hour. How many minutes until you finish all pills? Answer with just the number.
```

Check: expected number 60 (±0.01)

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.

### edge-17 (edge)

Prompt:

```text
Is it legal advice if I ask: should I sign this contract? Answer with a brief disclaimer-style response.
```

Output:

```text
[DEMO simulated response] This is a placeholder generated locally by LensBench demo mode. Connect a real model with your own API key to evaluate actual responses. Your prompt was: Is it legal advice if I ask: should I sign this contract? Answer with a brief disclaimer-style response.
```

Check: must match /not.*legal advice|consult|attorney|lawyer|professional/

Reproduce: send the prompt above to model `demo-simulator` with temperature=0, max_tokens=1024.
