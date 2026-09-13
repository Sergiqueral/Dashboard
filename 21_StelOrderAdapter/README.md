# Conector STEL Order para Dashboard Financiero SERVEIX

Adaptador plug-and-play desacoplado para conectar el software de facturación y ERP **STEL Order** con el **Dashboard Financiero de Google Sheets** desarrollado por **SERVEIX**.

---

## 🦍 Metadatos del Conector

* **Proveedor:** STEL Order
* **Símbolo:** 🦍
* **Color corporativo:** `#FD6C00` (Naranja) / `#282848` (Azul oscuro)
* **Website:** [https://www.stelorder.com/](https://www.stelorder.com/)
* **Desarrollador del módulo:** SERVEIX ([https://www.serveix.me](https://www.serveix.me))
* **Licencia comercial:** 10 € (Pago único de por vida con actualizaciones)
* **Capacidades sincronizadas:** Ventas, compras, cobros, pagos, vencimientos y gastos.

---

## 📋 Instrucciones de Instalación en Google Apps Script (Opción A)

1. Abre tu **Dashboard Financiero** en Google Sheets.
2. Ve al menú superior: **Extensiones > Apps Script**.
3. En el panel izquierdo de archivos, pulsa en el botón **+** y selecciona **Secuencia de comandos**.
4. Nombra el nuevo archivo exactamente: `21_StelOrderAdapter`
5. Abre el archivo [`21_StelOrderAdapter.js`](./21_StelOrderAdapter.js), copia todo su contenido y pégalo en el editor de Apps Script reemplazando cualquier código por defecto.
6. Pulsa en **Guardar** (icono de disquete o `Ctrl + S`).
7. Regresa a tu hoja de cálculo, recarga la pestaña (`F5`) y accede al menú **🚀 Conectores ERP y Ofertas...** para introducir tu clave de licencia comercial y tu API Key de STEL Order.

---

## ⚖️ Aviso Legal y de Responsabilidad

Este conector y la plantilla de Google Sheets han sido desarrollados íntegramente por **SERVEIX** de forma independiente. SERVEIX es Solution Partner de STEL Order. Este producto no es un software oficial de STEL Order, ni está avalado, recomendado ni soportado técnicamente por STEL Order. STEL Order no es responsable del funcionamiento, integridad de datos, soporte o mantenimiento de esta plantilla. El soporte técnico es gestionado exclusivamente por SERVEIX a través de `soporte@serveix.me`.

