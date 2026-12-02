import { getLevelInfo } from '../../shared/mockData'

export default function Account({ user, classes = [], xp, onJoin, onLogout }) {
	const { level } = getLevelInfo(xp)

	return (
		<>
			<header className="page-head">
				<h1>Account</h1>
			</header>
			<section className="panel">
				<h3>Profile</h3>
				<dl className="profile">
					<dt>Name</dt>
					<dd>{user.name}</dd>
					<dt>Role</dt>
					<dd>Student</dd>
					<dt>Level</dt>
					<dd>Level {level}, {xp} XP</dd>
				</dl>
			</section>
			<section className="panel">
				<h3>My classes</h3>
				{classes.length === 0 ? (
					<p className="empty">You haven't joined a class yet. Ask your teacher for a class code.</p>
				) : (
					<ul className="list">
						{classes.map(classroom => (
							<li key={String(classroom._id || classroom.id)}>
								<strong>{classroom.name}</strong>
							</li>
						))}
					</ul>
				)}
				<div className="account-actions">
					<button className="btn" onClick={onJoin}>
						Join a class
					</button>
				</div>
			</section>
			<button className="btn danger" onClick={onLogout}>
				Log out
			</button>
		</>
	)
}