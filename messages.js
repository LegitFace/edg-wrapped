// One line per slide, picked by how much the player did. Each row is [from this amount, message], biggest first.
const MESSAGES = {
  packs: [
    [10000, 'Do you ever close the game?'],
    [3000, 'Your scissors deserve a holiday.'],
    [1000, 'You clearly love the sound of foil.'],
    [200, 'That’s a solid habit.'],
    [20, 'You’re just warming up.'],
    [0, 'Barely a taste.'],
  ],
  // Percent of the list
  levels: [
    [100, 'The whole list. There’s nothing left to chase.'],
    [95, 'So close it must hurt.'],
    [60, 'Most of the list is yours.'],
    [25, 'Now that’s a proper collection.'],
    [5, 'The wall is filling up.'],
    [0, 'Every collection starts somewhere.'],
  ],
  copies: [
    [1000, 'That’s not a duplicate, that’s a currency.'],
    [100, 'Nobody needs this many. You have them anyway.'],
    [30, 'The packs really want you to have it.'],
    [10, 'It just keeps finding you.'],
    [0, 'Hardly a pile yet.'],
  ],
  trades: [
    [1000, 'You basically run the market.'],
    [200, 'You can’t resist a good deal.'],
    [50, 'You’re a regular at the trading table.'],
    [10, 'You trade when it counts.'],
    [0, 'Not much of a trader.'],
  ],
  duels: [
    [1000, 'You must love duels.'],
    [300, 'The arena knows your name.'],
    [100, 'You’re always up for a fight.'],
    [30, 'You don’t back down from a duel.'],
    [10, 'You like a duel now and then.'],
    [0, 'Not much of a dueler.'],
  ],
  dry: [
    [100, 'That’s not bad luck, that’s a grudge.'],
    [40, 'We’re so sorry.'],
    [20, 'The packs owe you one.'],
    [10, 'That one stings.'],
    [0, 'Luck never left you for long.'],
  ],
  // Tier of the rarest card, Common = 0
  rarest: [
    [6, 'There is no tier above it.'],
    [5, 'One step below the very top.'],
    [4, 'Definitely one to show off.'],
    [3, 'A fine centrepiece.'],
    [2, 'A good one to build on.'],
    [0, 'The big pull is still out there.'],
  ],
  // Cards owned
  share: [
    [10000, 'What a year. Rest those hands.'],
    [1000, 'That’s a year well spent.'],
    [100, 'A good year, and 2027 could be huge.'],
    [0, 'A small start. There’s always 2027.'],
  ],
}
const message = (slide, amount) => MESSAGES[slide].find(([from]) => amount >= from)[1]

if (typeof module !== 'undefined') module.exports = { MESSAGES, message }
