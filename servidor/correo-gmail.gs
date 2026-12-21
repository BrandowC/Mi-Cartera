// Envía desde TU Gmail los códigos de "Olvidé mi contraseña".
// Se pega en https://script.google.com (no lo ejecuta el servidor).
// La clave NO se escribe aquí: va en Configuración del proyecto > Propiedades
// de la secuencia de comandos, con el nombre CLAVE.

function doPost(e) {
  try {
    var datos = JSON.parse(e.postData.contents);
    var clave = PropertiesService.getScriptProperties().getProperty('CLAVE');
    if (!clave || datos.clave !== clave) return responder({ ok: false, error: 'clave incorrecta' });

    // Solo se puede enviar este mensaje: el asunto y el texto no vienen de afuera.
    var correo = String(datos.correo || '');
    var codigo = String(datos.codigo || '');
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(correo) || !/^\d{6}$/.test(codigo)) {
      return responder({ ok: false, error: 'datos incorrectos' });
    }
    MailApp.sendEmail({
      to: correo,
      name: 'Mi Cartera',
      subject: 'Tu código para cambiar la contraseña de Mi Cartera',
      body: 'Tu código es ' + codigo + '. Vence en 15 minutos.\nSi no lo pediste, ignora este correo.',
      htmlBody: '<div style="font-family:Arial,sans-serif;background:#0B232D;color:#fff;border-radius:16px;padding:28px;max-width:420px">' +
        '<h2 style="margin:0 0 12px">Mi Cartera</h2><p>Usa este código para cambiar tu contraseña:</p>' +
        '<p style="font-size:34px;letter-spacing:8px;color:#FFB08A;font-weight:bold">' + codigo + '</p>' +
        '<p style="color:#9CC0CA">Vence en 15 minutos. Si no lo pediste, ignora este correo.</p></div>'
    });
    return responder({ ok: true });
  } catch (error) {
    return responder({ ok: false, error: String(error) });
  }
}

function responder(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(ContentService.MimeType.JSON);
}
