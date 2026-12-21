import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Avatar, Aviso, Dato, Insignia, Seccion } from '@/components/Basicos';
import { Boton } from '@/components/Boton';
import { EstadoVacio } from '@/components/EstadoVacio';
import { TarjetaPrestamo } from '@/components/Listas';
import { Pantalla, volver } from '@/components/Pantalla';
import { Tarjeta } from '@/components/Tarjeta';
import { Texto } from '@/components/Texto';
import { useBorrarCliente } from '@/hooks/useBorrarCliente';
import { estadoDeCliente, useResumenes } from '@/hooks/useResumenes';
import { useStore } from '@/hooks/useStore';
import { espacio } from '@/theme/theme';
import { llamar, whatsapp } from '@/utils/contacto';
import { fechaCorta } from '@/utils/fechas';
import { formatCOP, formatCedula, formatCelular } from '@/utils/formato';

function Telefono({ titulo, numero }: { titulo: string; numero: string }) {
  return (
    <Tarjeta>
      <Texto tipo="pequena" suave>{titulo}</Texto>
      <Texto tipo="grande" negrita>{formatCelular(numero)}</Texto>
      <View style={{ flexDirection: 'row', gap: espacio.s }}>
        <Boton compacto icono="call" titulo="Llamar" onPress={() => llamar(numero)} style={{ flex: 1 }} />
        <Boton compacto variante="secundario" icono="logo-whatsapp" titulo="WhatsApp" onPress={() => whatsapp(numero)} style={{ flex: 1 }} />
      </View>
    </Tarjeta>
  );
}

export default function ClientePerfil() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cliente = useStore((s) => s.clientes.find((c) => c.id === id));
  const pagos = useStore((s) => s.pagos);
  const renovaciones = useStore((s) => s.renovaciones);
  const borrarCliente = useBorrarCliente();
  const resumenes = useResumenes().filter((r) => r.prestamo.clienteId === id);

  if (!cliente) {
    return (
      <Pantalla titulo="Cliente" atras>
        <EstadoVacio dibujo="clientes" titulo="Este cliente ya no existe" />
      </Pantalla>
    );
  }

  const ids = new Set(resumenes.map((r) => r.prestamo.id));
  const susPagos = pagos.filter((p) => ids.has(p.prestamoId));
  const susRenovaciones = renovaciones.filter((r) => r.clienteId === id);
  const saldo = resumenes.reduce((s, r) => s + r.saldo, 0);

  const eliminar = async () => {
    if (await borrarCliente(cliente, saldo)) volver();
  };

  return (
    <Pantalla titulo={cliente.nombre} subtitulo={`C.C. ${formatCedula(cliente.cedula)}`} atras>
      <Tarjeta>
        <View style={{ alignItems: 'center', gap: espacio.s }}>
          <Avatar nombre={cliente.nombre} foto={cliente.foto} tamano={100} />
          <Insignia estado={estadoDeCliente(resumenes)} />
          <Texto suave>Saldo pendiente</Texto>
          <Texto tipo="enorme" negrita>{formatCOP(saldo)}</Texto>
        </View>
      </Tarjeta>

      <Boton icono="add-circle" titulo="Nuevo préstamo" onPress={() => router.push(`/prestamo/nuevo?clienteId=${cliente.id}`)} />
      <View style={{ flexDirection: 'row', gap: espacio.s }}>
        <Boton compacto variante="secundario" icono="create" titulo="Editar datos" onPress={() => router.push(`/cliente/nuevo?id=${cliente.id}`)} style={{ flex: 1 }} />
        <Boton compacto variante="peligro" icono="trash" titulo="Borrar" onPress={eliminar} style={{ flex: 1 }} />
      </View>

      {cliente.celular ? (
        <Telefono titulo="Celular principal" numero={cliente.celular} />
      ) : (
        <Aviso tono="amarillo" texto="Falta el celular. Toca “Editar datos” para completarlo." />
      )}
      {cliente.celular2 ? <Telefono titulo="Celular alterno" numero={cliente.celular2} /> : null}

      <Tarjeta>
        <Dato etiqueta="Dirección" valor={cliente.direccion || '—'} />
        <Dato etiqueta="Barrio" valor={cliente.barrio || '—'} />
        <Dato etiqueta="Ciudad" valor={cliente.ciudad || '—'} />
        {cliente.refNombre ? <Dato etiqueta="Referencia" valor={cliente.refNombre} /> : null}
        {cliente.refTelefono ? (
          <>
            <Dato etiqueta="Tel. referencia" valor={formatCelular(cliente.refTelefono)} />
            <Boton compacto variante="secundario" icono="call" titulo="Llamar a la referencia" onPress={() => llamar(cliente.refTelefono)} />
          </>
        ) : null}
        {cliente.notas ? <Texto suave>Notas: {cliente.notas}</Texto> : null}
      </Tarjeta>

      <Seccion titulo="Préstamos" />
      {resumenes.length ? (
        resumenes.map((r, i) => <TarjetaPrestamo key={r.prestamo.id} indice={i} resumen={r} cliente={cliente} />)
      ) : (
        <EstadoVacio dibujo="prestamos" titulo="Aún no tiene préstamos" />
      )}

      {susRenovaciones.length ? (
        <>
          <Seccion titulo="Renovaciones" />
          {susRenovaciones.map((r) => (
            <Tarjeta key={r.id} etiqueta="Ver préstamo renovado" onPress={() => router.push(`/prestamo/${r.prestamoNuevoId}`)}>
              <Texto negrita>{fechaCorta(r.fecha)}</Texto>
              <Dato etiqueta="Saldo descontado" valor={formatCOP(r.saldoDescontado)} />
              <Dato etiqueta="Efectivo entregado" valor={formatCOP(r.efectivoEntregado)} />
            </Tarjeta>
          ))}
        </>
      ) : null}

      {susPagos.length ? (
        <>
          <Seccion titulo="Historial de pagos" />
          <Tarjeta>
            {susPagos.slice(0, 30).map((p) => (
              <Dato
                key={p.id}
                etiqueta={`${fechaCorta(p.fecha)}${p.tipo === 'renovacion' ? ' (renovación)' : ''}`}
                valor={formatCOP(p.valor)}
              />
            ))}
            {susPagos.length > 30 ? <Texto tipo="pequena" suave>Se muestran los 30 más recientes.</Texto> : null}
          </Tarjeta>
        </>
      ) : null}

    </Pantalla>
  );
}
