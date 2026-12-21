import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BotonFlotante, Buscador } from '@/components/Basicos';
import { EstadoVacio } from '@/components/EstadoVacio';
import { TarjetaCliente } from '@/components/Listas';
import { Chips } from '@/components/Opciones';
import { Pantalla } from '@/components/Pantalla';
import { estadoDeCliente, useResumenes } from '@/hooks/useResumenes';
import { useStore } from '@/hooks/useStore';
import { normalizar, plural, soloDigitos } from '@/utils/formato';

type Filtro = 'todos' | 'aldia' | 'mora' | 'pagado';

export default function Clientes() {
  const parametros = useLocalSearchParams<{ filtro?: Filtro }>();
  const clientes = useStore((s) => s.clientes);
  const resumenes = useResumenes();
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');

  // El inicio puede abrir esta pantalla con un filtro: se aplica y se limpia el parámetro.
  const [recibido, setRecibido] = useState<Filtro>();
  if (parametros.filtro !== recibido) {
    setRecibido(parametros.filtro);
    if (parametros.filtro) setFiltro(parametros.filtro);
  }
  useEffect(() => {
    if (parametros.filtro) router.setParams({ filtro: undefined });
  }, [parametros.filtro]);

  const texto = normalizar(busqueda.trim());
  const digitos = soloDigitos(busqueda);
  const lista = clientes
    .map((cliente) => {
      const suyos = resumenes.filter((r) => r.prestamo.clienteId === cliente.id);
      return { cliente, estado: estadoDeCliente(suyos), saldo: suyos.reduce((s, r) => s + r.saldo, 0) };
    })
    .filter(({ cliente, estado }) => {
      const coincide = !texto || normalizar(cliente.nombre).includes(texto) || (digitos !== '' && cliente.cedula.includes(digitos));
      return coincide && (filtro === 'todos' || estado === filtro);
    });

  return (
    <View style={{ flex: 1 }}>
      <Pantalla
        titulo="Clientes"
        subtitulo={plural(clientes.length, 'cliente', 'clientes')}
        flotante={<BotonFlotante sobreBarra pequeno titulo="Nuevo cliente" onPress={() => router.push('/cliente/nuevo')} />}
      >
        {clientes.length ? (
          <>
            <Buscador texto="Buscar por nombre o cédula" valor={busqueda} onChange={setBusqueda} />
            <Chips
              valor={filtro}
              onChange={setFiltro}
              opciones={[
                { valor: 'todos', nombre: 'Todos' },
                { valor: 'aldia', nombre: 'Al día' },
                { valor: 'mora', nombre: 'En mora' },
                { valor: 'pagado', nombre: 'Pagados' },
              ]}
            />
          </>
        ) : null}
        {!clientes.length ? (
          <EstadoVacio dibujo="clientes" titulo="Aún no tienes clientes" texto="Toca “Nuevo cliente” para agregar el primero." />
        ) : !lista.length ? (
          <EstadoVacio dibujo="clientes" titulo="No encontramos clientes" texto="Prueba con otro nombre o cambia el filtro." />
        ) : (
          lista.map((item, i) => <TarjetaCliente key={item.cliente.id} indice={i} {...item} />)
        )}
      </Pantalla>
    </View>
  );
}
