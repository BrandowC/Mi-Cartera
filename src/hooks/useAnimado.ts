import { useEffect, useRef, useState } from 'react';

/** Avanza suavemente hasta el valor nuevo (para gráficas y contadores). */
export function useAnimado(valor: number, duracion = 900): number {
  const [mostrado, setMostrado] = useState(0);
  const actual = useRef(0);

  useEffect(() => {
    const desde = actual.current;
    const inicio = Date.now();
    let cuadro = 0;
    const avanzar = () => {
      const t = Math.min((Date.now() - inicio) / duracion, 1);
      actual.current = desde + (valor - desde) * (1 - Math.pow(1 - t, 3));
      setMostrado(actual.current);
      if (t < 1) cuadro = requestAnimationFrame(avanzar);
    };
    cuadro = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(cuadro);
  }, [valor, duracion]);

  return mostrado;
}
