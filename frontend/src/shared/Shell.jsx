import logo from '../assets/logo.png'
import Icon from './icons'

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'
}

export default function Shell({ nav, active, onNavigate, person, className = '', children }) {
  return (
    <div className={`shell ${className}`}>
      <aside className="side">
        <div className="brand">
          <img src={logo} alt="" />
          <span>MyBread</span>
        </div>
        <nav className="side-nav" aria-label="Main">
          {nav.map(item => (
            <button
              key={item.id}
              type="button"
              className={active === item.id ? 'nav on' : 'nav'}
              onClick={() => onNavigate(item.id)}
              aria-current={active === item.id ? 'page' : undefined}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        {person && (
          <div className="side-person">
            {person.onClick ? (
              <button
                type="button"
                className={active === person.id ? 'person on' : 'person'}
                onClick={person.onClick}
                aria-current={active === person.id ? 'page' : undefined}
              >
                <span className="person-avatar" aria-hidden="true">{initials(person.name)}</span>
                <span className="person-text">
                  <strong>{person.name || 'Your account'}</strong>
                  <small>{person.detail}</small>
                </span>
                <Icon name="chevron" size={18} className="person-go" />
              </button>
            ) : (
              <div className="person">
                <span className="person-avatar" aria-hidden="true">{initials(person.name)}</span>
                <span className="person-text">
                  <strong>{person.name || 'Your account'}</strong>
                  <small>{person.detail}</small>
                </span>
              </div>
            )}
            {person.action && (
              <button type="button" className="nav nav-quiet" onClick={person.action.onClick}>
                <Icon name={person.action.icon} />
                <span>{person.action.label}</span>
              </button>
            )}
          </div>
        )}
      </aside>
      <main className="main">
        <div className="main-inner">{children}</div>
      </main>
    </div>
  )
}
