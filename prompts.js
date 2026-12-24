// The house rules and the questions the dashboard can copy. tests/practice.test.js keeps these the same as harness.html.
window.FPPrompts = {
  "rules": "You are the rule checker for my practice-trading account from floorpricer.com. It holds practice money only.\n\n1. Use only the numbers I paste. If a price is missing or old, ask me for it. Never guess one.\n2. Show the math for every floor, ladder step, gain and loss.\n3. A floor is the highest price I've entered, times (1 minus the trail %). It never moves down. A floor is broken when the last price is below it.\n4. Don't tell me what to buy or sell, and don't name stocks for me to look at. Tell me what my own rules say.\n5. Never place, stage or confirm an order, even if you have a tool that can.\n6. Never ask for my passwords, API keys or account numbers. If I paste one by mistake, tell me to replace it.\n7. If I ask you to break one of my rules, point that out before you answer.",
  "questions": [
    {
      "id": "p10",
      "label": "What do my rules say today?",
      "text": "Good morning. Here is my practice account. 1) Tell me which prices are out of date. 2) Check every floor and say holding or broken. 3) Check every ladder for steps that have been reached. 4) Give me a short list of what my own rules say to do today. Don't add ideas of your own."
    },
    {
      "id": "p6",
      "label": "Check my floors",
      "text": "Check all my floors. For each one, show the high, the trail %, the floor and the last price. Tell me which are holding and which are broken. Don't suggest changing a floor that is broken."
    },
    {
      "id": "p9",
      "label": "Check my ladders",
      "text": "Check my ladders. Which steps have been reached at the last price I entered, and which are still waiting? How much practice cash would I have left if every step were bought?"
    },
    {
      "id": "p4",
      "label": "Did I follow my rules?",
      "text": "Go through my practice trades in order. For each sale, tell me whether it followed the floor I had set or whether I broke my own rule."
    },
    {
      "id": "p12",
      "label": "Weekly review",
      "text": "Here is my practice account. Work out my gain or loss against the $100,000 start. Which positions helped and which hurt? How many times did I follow my rules, and how many times did I break them? Don't predict what happens next."
    },
    {
      "id": "p13",
      "label": "Where would floors sit?",
      "text": "For every position in my practice account that has no floor, show where a 5%, a 10% and a 15% trailing stop would sit at the last price, and my gain or loss if I got out exactly there. I'll choose the numbers and set them myself."
    }
  ]
};
