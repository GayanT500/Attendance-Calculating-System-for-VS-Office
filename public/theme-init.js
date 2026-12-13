try {
  if (localStorage.getItem('attendance-theme') === 'light') {
    document.documentElement.classList.remove('dark');
  }
} catch {
  // Ignore storage access errors in restricted contexts
}
