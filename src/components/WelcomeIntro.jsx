import { Link } from 'react-router';
import { FileSpreadsheet, Gavel, MonitorPlay, Plus, Trophy, Users } from 'lucide-react';
import { Button, Modal } from './ui.jsx';

const STEPS = [
  [Gavel, 'Create an auction', 'Name, date, purse per team and squad rules. Choose Online (teams bid from their phones) or In-room (you run it, the projector shows it).'],
  [FileSpreadsheet, 'Add players', 'Pick from the IPL player library, or upload your own Excel. The template has example rows and a “How to fill” sheet.'],
  [Users, 'Add teams', 'The 10 IPL teams are ready to use, or add your own. Teams join with the six-letter code you share.'],
  [MonitorPlay, 'Run it live', 'Open the live room on your laptop and the watch link on the projector. The Guide button explains every control.'],
  [Trophy, 'Results', 'Team by team squads, prices and purse left, plus one Excel file with everything.'],
];

/** Shown once after sign-up (and from "How it works" on the dashboard). */
export default function WelcomeIntro({ open, onClose, name }) {
  return (
    <Modal open={open} onClose={onClose} wide title={name ? `Welcome, ${name}` : 'How it works'}
      footer={<>
        <Button variant="ghost" onClick={onClose}>Got it</Button>
        <Link to="/auctions/new" className="btn btn-primary" onClick={onClose}><Plus />Create my first auction</Link>
      </>}>
      <div className="stack">
        <p className="muted" style={{ margin: 0 }}>Run a cricket player auction from start to finish in five steps.</p>
        <ol className="intro-steps">
          {STEPS.map(([Icon, title, text], i) => (
            <li key={title}>
              <span className="intro-num">{i + 1}</span>
              <Icon className="intro-icon" />
              <div><strong>{title}</strong><p className="small muted">{text}</p></div>
            </li>
          ))}
        </ol>
        <p className="small muted" style={{ margin: 0 }}>Joining someone else’s auction as a team? Enter their six-letter code on your dashboard.</p>
      </div>
    </Modal>
  );
}
