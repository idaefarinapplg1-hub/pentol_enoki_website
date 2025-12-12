/**
 * Checkout Page Script
 */
(function () {
    // Utility: format number to IDR
    function formatCurrency(num) {
        return 'Rp ' + (Number(num) || 0).toLocaleString('id-ID');
    }

    // Notification helper (simple)
    function showNotification(msg, type = 'info') {
        alert(msg);
    }

    // State
    let checkoutCart = [];
    let selectedItems = new Set();

    // Load cart data saved by cart.js
    function loadCheckoutCart() {
        const cartData = localStorage.getItem('checkout_cart');
        const container = document.getElementById('checkout-items');
        const emptyMsg = document.getElementById('empty-cart-message');

        if (!container) return;

        if (!cartData || cartData === '[]') {
            container.style.display = 'none';
            if (emptyMsg) emptyMsg.style.display = 'block';
            const submitBtn = document.getElementById('submit-order-btn');
            if (submitBtn) submitBtn.disabled = true;
            return;
        }

        checkoutCart = JSON.parse(cartData);
        container.style.display = '';
        if (emptyMsg) emptyMsg.style.display = 'none';
        renderCheckoutItems();
    }

    // Render items list
    function renderCheckoutItems() {
        const container = document.getElementById('checkout-items');
        if (!container) return;

        if (!checkoutCart.length) {
            container.innerHTML = '<p style="text-align:center;color:#666;padding:1rem;">Keranjang kosong</p>';
            return;
        }

        container.innerHTML = checkoutCart.map((item, idx) => {
            return `
            <div class="checkout-item" style="display:flex;align-items:center;padding:12px;border:1px solid #eee;margin-bottom:10px;border-radius:6px;">
                <label style="margin-right:12px;">
                    <input type="checkbox" class="checkout-item-checkbox" data-index="${idx}">
                </label>
                <img src="${item.image_url || '../assets/placeholder.jpg'}" onerror="this.src='../assets/placeholder.jpg'" style="width:80px;height:80px;object-fit:cover;border-radius:6px;margin-right:12px;">
                <div style="flex:1">
                    <div style="font-weight:600">${escapeHtml(item.product_name)}</div>
                    <div style="color:#666;margin-top:6px">Qty: <strong>${item.quantity}</strong> × ${formatCurrency(item.price)}</div>
                </div>
                <div style="min-width:120px;text-align:right;font-weight:700;color:#ff6b6b">
                    ${formatCurrency(item.price * item.quantity)}
                </div>
            </div>`;
        }).join('');

        // attach checkbox listeners
        document.querySelectorAll('.checkout-item-checkbox').forEach(cb => {
            cb.addEventListener('change', function () {
                const idx = Number(this.dataset.index);
                if (this.checked) selectedItems.add(idx); else selectedItems.delete(idx);
                updateSummary();
                updateSubmitButton();
            });
        });

        // wire select-all control (if present)
        document.getElementById('select-all-items')?.addEventListener('change', function () {
            toggleSelectAll(this.checked);
        });

        // default: select all items so users can submit immediately
        toggleSelectAll(true);

        updateSummary();
        updateSubmitButton();
    }

    function escapeHtml(text) {
        if (!text) return '';
        return text.replace(/[&<>\\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    }

    function toggleSelectAll(checked) {
        selectedItems.clear();
        const boxes = document.querySelectorAll('.checkout-item-checkbox');
        boxes.forEach((b, i) => {
            b.checked = checked;
            if (checked) selectedItems.add(Number(b.dataset.index));
        });
        updateSummary();
        updateSubmitButton();
    }

    function updateSummary() {
        let subtotal = 0;
        selectedItems.forEach(i => {
            const it = checkoutCart[i];
            if (it) subtotal += (it.price * it.quantity);
        });
        const tax = subtotal * 0.1;
        const shipping = (subtotal > 0 ? 10000 : 0);
        const total = subtotal + tax + shipping;

        const elSub = document.getElementById('checkout-subtotal');
        const elTax = document.getElementById('checkout-tax');
        const elShip = document.getElementById('checkout-shipping');
        const elTotal = document.getElementById('checkout-total');
        const elCount = document.getElementById('selected-items-count');

        if (elSub) elSub.textContent = formatCurrency(subtotal);
        if (elTax) elTax.textContent = formatCurrency(tax);
        if (elShip) elShip.textContent = formatCurrency(shipping);
        if (elTotal) elTotal.textContent = formatCurrency(total);
        if (elCount) elCount.innerHTML = `📦 <strong>${selectedItems.size}</strong> item dipilih`;
    }

    function updateSubmitButton() {
        const submitBtn = document.getElementById('submit-order-btn');
        if (!submitBtn) return;

        const fullName = document.getElementById('full_name')?.value.trim();
        const email = document.getElementById('email')?.value.trim();
        const phone = document.getElementById('phone')?.value.trim();
        const address = document.getElementById('address')?.value.trim();
        const city = document.getElementById('city')?.value.trim();
        const postalCode = document.getElementById('postal_code')?.value.trim();
        const paymentMethod = document.getElementById('payment_method')?.value;

        const isFormComplete = fullName && email && phone && address && city && postalCode && paymentMethod;
        const hasSelectedItems = selectedItems.size > 0;

        submitBtn.disabled = !(isFormComplete && hasSelectedItems);
    }

    // Form change listeners
    function attachFormListeners() {
        ['full_name','email','phone','address','city','postal_code','payment_method'].forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('input', updateSubmitButton);
            el.addEventListener('change', updateSubmitButton);
        });
    }

    // Submit order
    async function submitOrder(e) {
        e.preventDefault();
        if (selectedItems.size === 0) { showNotification('Pilih minimal 1 produk', 'error'); return; }

        const items = Array.from(selectedItems).map(i => checkoutCart[i]);
        if (!items.length) { showNotification('Item tidak ditemukan', 'error'); return; }

        // compute amounts to send to backend
        let subtotal = 0;
        items.forEach(it => { subtotal += (it.price * it.quantity); });
        const tax = subtotal * 0.1;
        const shipping = (subtotal > 0 ? 10000 : 0);
        const total = subtotal + tax + shipping;

        const payload = {
            full_name: document.getElementById('full_name')?.value || '',
            email: document.getElementById('email')?.value || '',
            phone: document.getElementById('phone')?.value || '',
            address: document.getElementById('address')?.value || '',
            city: document.getElementById('city')?.value || '',
            postal_code: document.getElementById('postal_code')?.value || '',
            payment_method: document.getElementById('payment_method')?.value || '',
            notes: document.getElementById('notes')?.value || '',
            items: items,
            subtotal: subtotal,
            tax: tax,
            shipping: shipping,
            total: total
        };

        const btn = document.getElementById('submit-order-btn');
        btn.disabled = true;
        const originalText = btn.textContent;
        btn.textContent = '⏳ Memproses...';

        try {
            const resp = await fetch('../../backend/api/orders.php', {
                method: 'POST',
                headers: {'Content-Type':'application/json', 'Accept':'application/json'},
                body: JSON.stringify(payload)
            });

            if (!resp.ok) {
                const text = await resp.text().catch(()=>"(no body)");
                console.error('Order POST failed', resp.status, text);
                showNotification(`Server error ${resp.status}: ${text.slice(0,200)}`);
                btn.disabled = false;
                btn.textContent = originalText;
                return;
            }

            const result = await resp.json().catch(async () => {
                const raw = await resp.text().catch(()=>'(no body)');
                return { success: false, message: 'Invalid JSON response from server: ' + String(raw).slice(0,200) };
            });

            if (result.success) {
                showNotification('Pesanan berhasil dibuat', 'success');
                localStorage.removeItem('checkout_cart');
                setTimeout(()=> {
                    const id = result.order_id || result.data?.order_id || '';
                    window.location.href = `order-detail.html?id=${id}`;
                }, 800);
            } else {
                console.error('Order creation failed', result);
                showNotification(result.message || 'Gagal membuat pesanan', 'error');
                btn.disabled = false;
                btn.textContent = originalText;
            }
        } catch (err) {
            console.error('Network or JS error while creating order', err);
            showNotification('Terjadi kesalahan jaringan atau server. Cek console (F12).', 'error');
            btn.disabled = false;
            btn.textContent = originalText;
        }
    }

    // Initialize on DOM ready
    document.addEventListener('DOMContentLoaded', function () {
        // Debug/fix: ensure address textarea is editable and log its state
        try {
            const addr = document.getElementById('address');
            if (addr) {
                console.log('checkout: address element found', { disabled: addr.disabled, readOnly: addr.readOnly, tabindex: addr.tabIndex });
                addr.disabled = false;
                addr.readOnly = false;
                addr.style.pointerEvents = 'auto';
                if (!addr.hasAttribute('tabindex')) addr.tabIndex = 0;
                addr.addEventListener('focus', () => console.log('checkout: address focused'));
            } else {
                console.warn('checkout: address element NOT found');
            }
        } catch (e) {
            console.error('checkout: error checking address element', e);
        }

        loadCheckoutCart();
        attachFormListeners();
        // attach form submit and direct button click (robust if button isn't type=submit)
        document.getElementById('checkout-form')?.addEventListener('submit', submitOrder);
        document.getElementById('submit-order-btn')?.addEventListener('click', submitOrder);
        const selectAll = document.getElementById('select-all-items');
        if (selectAll) {
            selectAll.addEventListener('change', function () { toggleSelectAll(this.checked); });
        }
    });

    // expose helpers
    window.updateCheckoutSubmitState = updateSubmitButton;
    window.formatCurrency = formatCurrency;
})();