import { useState } from 'react';
import { useNavigate } from 'react-router';
import { SearchInput } from '@ixa/ui';
import styles from './HeaderSearch.module.css';

/** Searches assets by name, id or type; Enter opens the asset list filtered by the query. */
export function HeaderSearch() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  return (
    <form
      role="search"
      className={styles.search}
      onSubmit={(event) => {
        event.preventDefault();
        const q = query.trim();
        navigate(q ? `/assets?q=${encodeURIComponent(q)}` : '/assets');
        setQuery('');
      }}
    >
      <SearchInput
        aria-label="Search assets"
        placeholder="Search assets"
        size="sm"
        value={query}
        onValueChange={setQuery}
      />
    </form>
  );
}
