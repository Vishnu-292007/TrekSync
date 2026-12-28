import { Search, X } from 'lucide-react'

export default function LocationSearch({ value, onChange, onSubmit, onClear, disabled = false }) {
  return (
    <form className="location-search" onSubmit={onSubmit} role="search">
      <label htmlFor="destination-search">Find a destination</label>
      <div className="location-search__field">
        <Search aria-hidden="true" size={19} />
        <input
          id="destination-search"
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Search by destination name"
          autoComplete="off"
          aria-describedby="destination-search-note"
        />
        {value && (
          <button className="location-icon-button" type="button" onClick={onClear} aria-label="Clear destination search">
            <X size={17} />
          </button>
        )}
        <button className="location-button location-button--primary location-search__submit" type="submit" disabled={disabled || !value.trim()}>
          Search
        </button>
      </div>
      <p id="destination-search-note">Destination search will be available when Location Service is connected.</p>
    </form>
  )
}
