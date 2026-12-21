import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BotonFlotante, Buscador } from '@/components/Basicos';
import { EstadoVacio } from '@/components/EstadoVacio';
import { TarjetaPrestamo } from '@/components/Listas';
import { Chips } from '@/components/Opciones';
import { Pantalla } from '@/components/Pantalla';
import { useResumenes } from '@/hooks/useResumenes';
import { useStore } from '@/hooks/useStore';
import { normalizar, plural } from '@/utils/formato';

type Filtro = 'activos' | 'mora' | 'pagados' | 'todos';

export default function Prestamos() {
  const clientes = useStore((s) => s.clientes);
  const resumenes = useResumenes();
  const [filtro, setFiltro] = useState<Filtro>('activos');
  const [busqueda, setBusqueda] = useState('');
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const texto = normalizar(busqueda.trim());

  const lista = resumenes.filter((r) => {
    if (texto && !normalizar(porId.get(r.prestamo.clienteId)?.nombre ?? '').includes(texto)) return false;
    if (filtro === 'activos') return r.saldo > 0;
    if (filtro === 'mora') return r.estado === 'mora';
    if (filtro === 'pagados') return r.saldo <= 0;
    return true;
  });
  const activos = resumenes.filter((r) => r.saldo > 0).length;

  return (
    <View style={{ flex: 1 }}>
      <Pantalla
        titulo="Préstamos"
        subtitulo={plural(activos, 'préstamo activo', 'préstamos activos')}
        flotante={<BotonFlotante sobreBarra pequeno titulo="Nuevo préstamo" onPress={() => router.push('/prestamo/nuevo')} />}
      >
        {resumenes.length ? (
          <>
            <Buscador texto="Buscar por nombre del cliente" valor={busqueda} onChange={setBusqueda} />
            <Chips
              valor={filtro}
              onChange={setFiltro}
              opciones={[
                { valor: 'activos', nombre: 'Activos' },
                { valor: 'mora', nombre: 'En mora' },
                { valor: 'pagados', nombre: 'Pagados' },
                { valor: 'todos', nombre: 'Todos' },
              ]}
            />
          </>
        ) : null}
        {!resumenes.length ? (
          <EstadoVacio dibujo="prestamos" titulo="Aún no tienes préstamos" texto="Toca “Nuevo préstamo” y te guiamos paso a paso." />
        ) : !lista.length ? (
          <EstadoVacio dibujo="prestamos" titulo="No hay préstamos en este filtro" />
        ) : (
          lista.map((r, i) => <TarjetaPrestamo key={r.prestamo.id} indice={i} resumen={r} cliente={porId.get(r.prestamo.clienteId)} />)
        )}
      </Pantalla>
    </View>
  );
}
