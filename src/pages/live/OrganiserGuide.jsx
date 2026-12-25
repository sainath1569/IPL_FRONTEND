import { Modal } from '../../components/ui.jsx';

/*
 * The organiser's guide: every control, what it does, and what the room sees.
 * [control, what happens, what the projector / teams see]
 */
// Each section of the organiser's screen: where it is, what it is for, and what every control in it does.
const ROOM = [
  { title: '1 · Top bar', where: 'Across the top of the screen.', about: 'Auction name and status, and the tools you need any time.', items: [
    ['Guide', 'Opens this guide (or press ?).'],
    ['Results', 'Opens the results page: squads, prices and purse left for every team.'],
    ['Export Excel', 'Downloads the complete results file. Works during and after the auction.'],
    ['Copy watch link', 'Copies the link for the projector and anyone watching. Open it on the projector laptop.'],
  ] },
  { title: '2 · Player column', where: 'Left side.', about: 'Who is on the block now (or who is up next between players): photo, set, role, country, age and base price. Click the panel icon at its top to hide it.', items: [] },
  { title: '3 · Auctioneer controls header', where: 'Top of the middle section.', about: 'Room-wide tools.', items: [
    ['Screen message', 'Shows a short line on every screen, like “Tea break · back at 4:15”. Take it down when done.'],
    ['Bonus / penalty', 'Adds to or takes from a team’s purse, with a reason. Their purse left changes everywhere.'],
    ['Pause / Resume', 'Freezes the auction: nothing can be sold and the next player does not open. Resume carries on.'],
    ['End', 'Finishes the auction. Results and Excel are ready straight away.'],
  ] },
  { title: '4 · Price', where: 'Big panel in the middle.', about: 'The current price. Call it out loud in the room and move it here as teams bid; the projector follows instantly.', items: [
    ['− / +', 'Lowers or raises the price by one step (the step grows with the price, from the auction rules).'],
    ['Type a price', '75 = ₹75 L, 2.4 Cr = ₹2.4 Cr. It can’t go below the base price.'],
    ['+50 L / +1 Cr / +2 Cr', 'Quick jumps when bidding is fast.'],
  ] },
  { title: '5 · Team cards', where: 'Under the price.', about: 'One card per team with purse left and squad size. Tap the team that is bidding; the other cards dim.', items: [
    ['Greyed-out card', 'That team can’t buy at this price: not enough purse, squad full, or overseas slots used up. The reason is written on the card.'],
  ] },
  { title: '6 · Bottom bar', where: 'Bottom of the middle section.', about: 'Changes with what you are doing.', items: [
    ['Going once → Going twice → Sell to …', 'After picking a team. Press three times (or G). Nothing moves on its own. A new price or another team starts over.'],
    ['Sell now', 'Sells straight away to the picked team at the current price.'],
    ['✕', 'Unpicks the team and stops the call.'],
    ['Mark unsold (U)', 'When no team is picked. Nobody bought the player; they go to the unsold list.'],
    ['Change player', 'Puts a player of your choice up instead. The current one goes back to the list.'],
    ['Skip', 'Sends the current player to the back of the list and opens the next one.'],
    ['Undo last result', 'Cancels the last sold / unsold: the money goes back and the player is up again.'],
  ] },
  { title: '7 · Between players', where: 'Middle section, after every sold / unsold.', about: 'The result banner (SOLD to … for ₹X, or UNSOLD) and a countdown. The next player opens by itself after 4 seconds; press Pause to hold it.', items: [
    ['Open next player (N)', 'Opens it now instead of waiting.'],
    ['Choose a player', 'Pick who comes next.'],
    ['Bring back unsold', 'Puts every unsold player back in the list for another round.'],
  ] },
  { title: '8 · Right column', where: 'Right side.', about: 'Sold history, Teams and Players tabs. Hide it with the panel icon at its top.', items: [
    ['Sold history', 'Every result, newest first. Tap a sale to change its team or price; both teams are recounted.'],
    ['Teams', 'Purse left, squad and overseas count for each team. Tap a team to see its squad.'],
    ['Players', 'The full list: who is up next, sold and unsold.'],
  ] },
  { title: '9 · Projector (watch link)', where: 'The second screen.', about: 'Shows the player, role and status, the price, “Going once… to [team]”, and a big green SOLD or grey UNSOLD stamp for 4 seconds. Teams on the left, sold history on the right; both can be hidden for a bigger player.', items: [] },
];

const ONLINE = [
  { title: '1 · Top bar', where: 'Across the top.', about: 'Guide, Results, Export Excel and Copy watch link, as in any auction.', items: [] },
  { title: '2 · Stage', where: 'Middle.', about: 'The player on the block, the current bid, the leading team and the bid timer. Teams bid from their phones; each bid restarts the timer. When it runs out the player goes to the highest bidder, or unsold if nobody bid.', items: [] },
  { title: '3 · Organiser console', where: 'Right side, above the tabs.', about: 'Your controls.', items: [
    ['Start / Pause / Resume / End', 'Run the auction. Players go up one after another automatically.'],
    ['Sell (S) / Mark unsold (U)', 'End the bidding early yourself.'],
    ['Bid for a team (1–9)', 'Bid for a team that is in the room without a phone.'],
    ['Undo last bid (Z)', 'Removes the latest bid; the one before leads again.'],
    ['Skip to the back', 'Sends the current player to the end of the list.'],
    ['Undo last result', 'Cancels the last sold / unsold.'],
    ['Screen message / Bonus or penalty', 'A line on every screen / change a team’s purse with a reason.'],
  ] },
  { title: '4 · Side columns', where: 'Left and right.', about: 'Teams with purse left; Bids, Results and Players tabs. Tap a sale in Results to fix its team or price.', items: [] },
];

const KEYS_ROOM = [['N', 'Open the next player'], ['+ or ↑', 'Raise the price one step'], ['− or ↓', 'Lower the price one step'], ['G', 'Going once → going twice → sell, for the picked team'], ['Esc', 'Stop the call'], ['U', 'Mark unsold'], ['?', 'Open this guide']];
const KEYS_ONLINE = [['N', 'Open the next player'], ['S', 'Sell to the highest bidder'], ['U', 'Mark unsold'], ['Z', 'Undo the last bid'], ['1 – 9', 'Bid for team 1 to 9'], ['?', 'Open this guide']];

export default function OrganiserGuide({ open, onClose, isRoom }) {
  const groups = isRoom ? ROOM : ONLINE;
  const keys = isRoom ? KEYS_ROOM : KEYS_ONLINE;
  return (
    <Modal open={open} onClose={onClose} wide title={isRoom ? 'Organiser guide · In-room auction' : 'Organiser guide · Online auction'}>
      <div className="stack guide">
        <p className="muted small" style={{ margin: 0 }}>
          {isRoom
            ? 'You run the auction: call the price out loud, move it here, pick the team and sell. Teams don’t bid from phones. The projector shows everything as you do it.'
            : 'Teams bid from their phones. You start the auction and step in when needed; the timer sells each player to the highest bidder.'}
        </p>
        {groups.map((g) => (
          <section key={g.title} className="guide-group">
            <h4>{g.title} <span className="guide-where">{g.where}</span></h4>
            <p className="small" style={{ margin: '0 0 6px' }}>{g.about}</p>
            {g.items.length > 0 && (
              <dl className="guide-items">
                {g.items.map(([c, what]) => <div key={c}><dt>{c}</dt><dd className="small muted">{what}</dd></div>)}
              </dl>
            )}
          </section>
        ))}
        <section className="guide-group">
          <h4>Keyboard</h4>
          <table className="table guide-table">
            <tbody>{keys.map(([k, v]) => <tr key={k}><td style={{ width: 120 }}><kbd className="lv-kbd">{k}</kbd></td><td className="small">{v}</td></tr>)}</tbody>
          </table>
        </section>
      </div>
    </Modal>
  );
}
