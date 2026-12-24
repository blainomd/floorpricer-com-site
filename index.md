# FloorPricer: Set your floor once. It only moves up.

FloorPricer teaches three rule-based trading strategies (trailing stop, ladder buy, the Wheel) and gives you a $100,000 practice-money dashboard that works with your own Claude. Not investment advice. No stock picks. It never places an order, connects to a brokerage or asks for keys.

## Three strategies
- **Trailing stop.** Set a floor a chosen % below the highest price reached. It moves up with new highs and never down. When the price drops through it, your rule says exit. If the price jumps past the floor, you get out lower than the floor.
- **Ladder buy.** Plan fixed dollar amounts at lower prices in advance. It lowers your average cost, and it also puts more money into something that is dropping.
- **The Wheel.** Sell a cash-secured put; if assigned, own 100 shares and sell covered calls. The premiums are small and fixed. The losses, if the stock falls hard, are not. The dashboard tracks shares only, so practise this one as a worked example.

## What a 15% floor would have done in six real crashes
Set at the exact peak, checked once a day, sold at the first closing price below the floor.

| Event | Peak and low (daily close) | Fall if you held | Exit |
|---|---|---|---|
| S&P 500, Feb to Mar 2020 | 3,386 to 2,237 | -33.9% | -18.9% (Mar 9, 2020) |
| NASDAQ, Mar 2000 to Oct 2002 | 5,049 to 1,114 | -77.9% | -16.3% (Apr 3, 2000) |
| S&P 500, Jan to Oct 2022 | 4,797 to 3,577 | -25.4% | -16.8% (May 9, 2022) |
| Tesla, Nov 2021 to Jan 2023 | $409.97 to $108.10 | -73.6% | -16.8% (Nov 9, 2021) |
| S&P 500, Oct 2007 to Mar 2009 | 1,565 to 677 | -56.8% | -15.3% (Jan 18, 2008) |
| Meta, Sep 2021 to Nov 2022 | $382.18 to $88.91 | -76.7% | -15.3% (Oct 12, 2021) |

Figures: daily closing prices from Yahoo Finance, read December 24, 2026, without dividends or trading costs. These events were chosen because they were crashes, and nobody sets a floor at the exact peak. After the 2020 crash the S&P 500 closed above its old high on August 18, 2020, so someone who stayed out missed the recovery. Naming a company here isn't a suggestion to buy or sell it.

## Pages
- [Try the floor simulator](https://floorpricer.com/#floor-lab): Pick one of three made-up markets (a crash, a dip that recovers, an overnight drop), drag a trailing stop from 3% to 25% and see where it takes you out.
- [Read the three strategies](https://floorpricer.com/#strategies): Trailing stop, ladder buy and the Wheel, step by step, with how each can lose money.
- [See six real crashes with a 15% floor](https://floorpricer.com/#scenarios-table): Daily closing prices: where a 15% trailing stop set at the peak would have got out.
- [Take the three lessons](https://floorpricer.com/learn.html): Trailing stops, ladders and the Wheel, and keeping a rule, each with how it can lose money and a practice question.
- [Copy the house rules and prompts for Claude](https://floorpricer.com/harness.html): Nine checks and five workflows for a practice account you paste in.
- [Use the practice dashboard](https://floorpricer.com/app.html): Record practice trades with a note, set floors, plan ladders, see what your rules say and whether you followed them. Saved in the browser only. Has a made-up example to look around first.

## Risk
All investing involves risk, including losing everything you put in. Trailing stops don't guarantee a profit. Practice results are hypothetical and leave out trading costs and taxes. AI assistants make mistakes, so check their work. Published by Blaine Warkentine, MD (not a practicing physician). General information; not financial, tax or legal advice.
