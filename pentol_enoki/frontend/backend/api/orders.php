<?php
/**
 * Orders API Endpoint
 */

require_once __DIR__ . '/../config/config.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';
require_once __DIR__ . '/../models/Order.php';

$database = new Database();
$db = $database->getConnection();
$order = new Order($db);
$auth = new Auth();

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $auth->requireLogin();
        
        if (isset($_GET['id'])) {
            $orderId = $_GET['id'];
            $orderData = $order->getById($orderId);
            
            if (!$orderData) {
                jsonResponse(['success' => false, 'message' => 'Order not found'], 404);
            }
            
            // Check permission
            if (!$auth->isAdmin() && $orderData['user_id'] != $_SESSION['user_id']) {
                jsonResponse(['success' => false, 'message' => 'Access denied'], 403);
            }
            
            $items = $order->getItems($orderId);
            $tracking = $order->getTracking($orderId);
            
            jsonResponse([
                'success' => true,
                'data' => [
                    'order' => $orderData,
                    'items' => $items,
                    'tracking' => $tracking
                ]
            ]);
        } else {
            if ($auth->isAdmin()) {
                $orders = $order->getAll();
            } else {
                $orders = $order->getByUser($_SESSION['user_id']);
            }
            
            jsonResponse(['success' => true, 'data' => $orders]);
        }
        break;
        
    case 'POST':
        $auth->requireLogin();
        
        $data = json_decode(file_get_contents("php://input"), true);
        
        if (!isset($data['items']) || empty($data['items'])) {
            jsonResponse(['success' => false, 'message' => 'Order items required'], 400);
        }
        
        // compute subtotal from provided value or from items
        $subtotal = isset($data['subtotal']) ? floatval($data['subtotal']) : 0;
        if (($subtotal == 0) && isset($data['items']) && is_array($data['items'])) {
            foreach ($data['items'] as $it) {
                $p = floatval($it['price'] ?? 0);
                $q = intval($it['quantity'] ?? 0);
                $subtotal += $p * $q;
            }
        }

        $tax = isset($data['tax']) ? floatval($data['tax']) : ($subtotal * 0.1);
        $shipping = isset($data['shipping']) ? floatval($data['shipping']) : ($subtotal > 0 ? 10000 : 0);
        $total_amount = isset($data['total_amount']) ? floatval($data['total_amount']) : ($subtotal + $tax + $shipping);

        $orderData = [
            'subtotal' => $subtotal,
            'tax' => $tax,
            'shipping' => $shipping,
            'total_amount' => $total_amount,
            'payment_method' => sanitizeInput($data['payment_method'] ?? 'cod'),
            'shipping_address' => sanitizeInput($data['shipping_address'] ?? ''),
            'phone' => sanitizeInput($data['phone'] ?? ''),
            'notes' => sanitizeInput($data['notes'] ?? '')
        ];
        
        $result = $order->create($_SESSION['user_id'], $orderData, $data['items']);
        
        if ($result['success']) {
            jsonResponse($result, 201);
        } else {
            jsonResponse($result, 500);
        }
        break;
        
    case 'PUT':
        $auth->requireAdmin();
        
        $data = json_decode(file_get_contents("php://input"), true);
        $orderId = $data['order_id'] ?? $_GET['id'] ?? null;
        
        if (!$orderId) {
            jsonResponse(['success' => false, 'message' => 'Order ID required'], 400);
        }
        
        $status = $data['status'] ?? null;
        $description = $data['description'] ?? '';
        
        if (!$status) {
            jsonResponse(['success' => false, 'message' => 'Status required'], 400);
        }
        
        $result = $order->updateStatus($orderId, $status, $description);
        
        if ($result) {
            jsonResponse(['success' => true, 'message' => 'Order status updated']);
        } else {
            jsonResponse(['success' => false, 'message' => 'Failed to update order'], 500);
        }
        break;
        
    default:
        jsonResponse(['success' => false, 'message' => 'Method not allowed'], 405);
}
?>
