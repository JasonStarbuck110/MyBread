import LevelRing from '../components/LevelRing'
import { money } from '../data'
import { getLevelInfo } from '../../shared/mockData'
import '../dashboard.css'

function assignmentStatus(assignment) {
	switch (assignment.completionStatus) {
		case 'rewarded':
			return 'Completed — reward claimed'
		case 'completed':
			return 'Completed — reward pending'
		case 'previously_completed':
			return 'Completed before assignment — reward not eligible'
		default:
			return 'Assigned'
	}
}

export default function Home({
	user,
	total,
	cash,
	xp,
	lessons,
	setPage,
	onOpenLesson,
	classes = [],
	onJoin,
	assignments = [],
	assignmentsError = '',
	onOpenAssignment
}) {
	const next = lessons.find(l => l.status === 'next')
	const { level, xpNext } = getLevelInfo(xp)
	const classNames = classes.map(cls => cls.name).filter(Boolean).join(' and ')

	return (
		<div className="dash">
			<header className="dash-header">
				<div className="dash-header-text">
					<h1 className="dash-greeting">Good to see you, {user.name?.trim().split(/\s+/)[0] || 'Student'}</h1>
					{classNames && <p className="dash-classes">{classNames}</p>}
				</div>
				<button type="button" className="dash-btn" onClick={onJoin}>
					Join class
				</button>
			</header>

			<section className="dash-hero" aria-label="Learning progress">
				<div className="dash-hero-body">
					<h2 className="dash-hero-title">
						{xpNext - xp} XP to level {level + 1}
					</h2>
					<p className="dash-hero-text">
						Finish "{next?.title ?? 'All lessons complete'}" to earn {next?.xp ?? 0} XP and move closer.
					</p>
					<button
						type="button"
						className="dash-btn"
						onClick={() => next && onOpenLesson(next.id)}
						disabled={!next}
					>
						Continue lesson
					</button>
				</div>
				<div className="dash-hero-side">
					<LevelRing level={level} xp={xp} xpNext={xpNext} />
				</div>
			</section>

			<div className="dash-grid">
				<section className="dash-card">
					<h3 className="dash-card-title">Daily quests</h3>
					<div className="dash-empty dash-empty-center">
						<p>Daily quests are not available yet.</p>
					</div>
				</section>

				<section className="dash-card">
					<h3 className="dash-card-title">Your portfolio</h3>
					<p className="dash-portfolio-value">{money(total)}</p>
					<p className="dash-portfolio-cash">{money(cash)} available to invest</p>
					<button
						type="button"
						className="dash-btn dash-btn-outline"
						onClick={() => setPage('stocks')}
					>
						Open stocks
					</button>
				</section>
			</div>

			<section className="dash-card dash-assigned">
				<h3 className="dash-card-title">Assigned</h3>
				{assignmentsError && (
					<p role="alert" className="dash-error">{assignmentsError}</p>
				)}
				{!assignmentsError && assignments.length === 0 && (
					<div className="dash-empty">
						<p>You have no assigned lessons yet.</p>
					</div>
				)}
				{assignments.length > 0 && (
					<ul className="dash-assign-list">
						{assignments.map(assignment => (
							<li key={assignment._id} className="dash-assign-item">
								<div className="dash-assign-info">
									<strong>{assignment.title}</strong>
									<span className="dash-assign-status">{assignmentStatus(assignment)}</span>
									<span>{assignment.instructions}</span>
									<span>
										Due {assignment.dueDate ? String(assignment.dueDate).slice(0, 10) : 'Not specified'}
										{' · '}
										{assignment.rewardXp || 0} XP
										{' + $'}
										{((assignment.rewardCashCents || 0) / 100).toFixed(2)}
									</span>
								</div>
								<button
									type="button"
									className="dash-btn dash-btn-outline dash-btn-small"
									onClick={() => onOpenAssignment(assignment)}
								>
									Open
								</button>
							</li>
						))}
					</ul>
				)}
			</section>
		</div>
	)
}