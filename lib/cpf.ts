// Confere os dois dígitos verificadores (o banco repete a validação).
export function cpfValido(valor: string) {
  const c = valor.replace(/\D/g, "");
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  return [9, 10].every((n) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10 === Number(c[n]);
  });
}
