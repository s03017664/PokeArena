package com.ngpaklam.pokearena

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import org.java_websocket.WebSocket
import org.java_websocket.client.WebSocketClient
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.handshake.ServerHandshake
import org.java_websocket.server.WebSocketServer
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URI
import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.Executors

/**
 * PokeArena v4.0 — Zero-Install Local HTTP Static Server + Multi-Peer LAN WebSocket Server + NSD
 * Serves assets/web/ directly over Wi-Fi / Mobile Hotspot so any iPhone (Safari) or Android (Chrome)
 * can scan the Host's QR Code and immediately play or spectate without installing the APK!
 */
class LanDuelManager(
    private val context: Context,
    private val onMessage: (String) -> Unit,
    private val onStatus: (String, String) -> Unit
) {
    private var server: WebSocketServer? = null
    private var client: WebSocketClient? = null
    private val connectedPeers = CopyOnWriteArraySet<WebSocket>()
    private var httpServerSocket: ServerSocket? = null
    private val httpExecutor = Executors.newCachedThreadPool()
    @Volatile private var httpRunning = false
    private var httpPort = 0

    private var nsdManager: NsdManager? = null
    private var regListener: NsdManager.RegistrationListener? = null
    private var discListener: NsdManager.DiscoveryListener? = null

    fun startHost(roomCode: String): String {
        stopAll()
        val ip = getLocalIpv4Address() ?: "127.0.0.1"
        val servedHttpPort = startStaticHttpServer()

        val wsServer = object : WebSocketServer(InetSocketAddress(0)) {
            override fun onOpen(conn: WebSocket, handshake: ClientHandshake) {
                connectedPeers.add(conn)
                onStatus("peer_connected", conn.remoteSocketAddress?.toString() ?: "LAN Peer")
            }

            override fun onClose(conn: WebSocket, code: Int, reason: String, remote: Boolean) {
                connectedPeers.remove(conn)
                if (connectedPeers.isEmpty()) {
                    onStatus("peer_disconnected", reason)
                }
            }

            override fun onMessage(conn: WebSocket, message: String) {
                connectedPeers.add(conn)
                onMessage(message)
            }

            override fun onError(conn: WebSocket?, ex: Exception) {
                onStatus("error", ex.message ?: "LAN error")
            }

            override fun onStart() {
                val wsUrl = "ws://$ip:$port"
                val httpBase = if (servedHttpPort > 0) "http://$ip:$servedHttpPort" else ""
                registerNsdService(roomCode, port)
                // Send both wsUrl and httpBase separated by "|" so JS builds zero-install HTTP+WS QR URLs!
                onStatus("host_started", "$wsUrl|$httpBase")
            }
        }
        wsServer.isReuseAddr = true
        wsServer.start()
        server = wsServer
        return ""
    }

    /**
     * Ultra-lightweight embedded HTTP 1.1 server serving Android assets/web/ over local Wi-Fi/Hotspot.
     */
    private fun startStaticHttpServer(): Int {
        return try {
            val srv = ServerSocket(0)
            srv.reuseAddress = true
            httpServerSocket = srv
            httpPort = srv.localPort
            httpRunning = true

            httpExecutor.execute {
                while (httpRunning && !srv.isClosed) {
                    try {
                        val sock = srv.accept()
                        httpExecutor.execute { handleHttpClient(sock) }
                    } catch (_: Exception) {
                        break
                    }
                }
            }
            httpPort
        } catch (_: Exception) {
            0
        }
    }

    private fun handleHttpClient(socket: Socket) {
        socket.use { s ->
            try {
                s.soTimeout = 5000
                val reader = BufferedReader(InputStreamReader(s.getInputStream()))
                val requestLine = reader.readLine() ?: return
                val parts = requestLine.split(" ")
                if (parts.size < 2) return
                var rawPath = parts[1].substringBefore("?")
                if (rawPath == "/" || rawPath.isBlank()) rawPath = "/index.html"
                // Prevent path traversal
                val safeRel = rawPath.trimStart('/').replace("..", "")
                val assetPath = "web/$safeRel"

                val bytes = try {
                    context.assets.open(assetPath).use { it.readBytes() }
                } catch (_: Exception) {
                    null
                }

                val out = s.getOutputStream()
                if (bytes != null) {
                    val mime = guessMimeType(safeRel)
                    val header = buildString {
                        append("HTTP/1.1 200 OK\r\n")
                        append("Content-Type: $mime\r\n")
                        append("Content-Length: ${bytes.size}\r\n")
                        append("Access-Control-Allow-Origin: *\r\n")
                        append("Cache-Control: no-cache\r\n")
                        append("Connection: close\r\n\r\n")
                    }
                    out.write(header.toByteArray(Charsets.UTF_8))
                    out.write(bytes)
                } else {
                    val body = "Not Found".toByteArray(Charsets.UTF_8)
                    val header = "HTTP/1.1 404 Not Found\r\nContent-Length: ${body.size}\r\nConnection: close\r\n\r\n"
                    out.write(header.toByteArray(Charsets.UTF_8))
                    out.write(body)
                }
                out.flush()
            } catch (_: Exception) {
            }
        }
    }

    private fun guessMimeType(path: String): String = when {
        path.endsWith(".html") -> "text/html; charset=utf-8"
        path.endsWith(".js") -> "application/javascript; charset=utf-8"
        path.endsWith(".css") -> "text/css; charset=utf-8"
        path.endsWith(".json") -> "application/json; charset=utf-8"
        path.endsWith(".svg") -> "image/svg+xml"
        path.endsWith(".png") -> "image/png"
        path.endsWith(".ico") -> "image/x-icon"
        else -> "application/octet-stream"
    }

    fun connectClient(wsUrl: String) {
        stopAll()
        try {
            val wsClient = object : WebSocketClient(URI(wsUrl)) {
                override fun onOpen(handshakedata: ServerHandshake) {
                    onStatus("peer_connected", wsUrl)
                }

                override fun onMessage(message: String) {
                    onMessage(message)
                }

                override fun onClose(code: Int, reason: String, remote: Boolean) {
                    onStatus("peer_disconnected", reason)
                }

                override fun onError(ex: Exception) {
                    onStatus("error", ex.message ?: "Client error")
                }
            }
            wsClient.connectionLostTimeout = 10
            wsClient.connect()
            client = wsClient
        } catch (e: Exception) {
            onStatus("error", e.message ?: "Invalid LAN URL")
        }
    }

    fun discoverRoom(roomCode: String) {
        try {
            val mgr = context.applicationContext.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return
            nsdManager = mgr
            val targetName = "PokeArena_$roomCode"
            val listener = object : NsdManager.DiscoveryListener {
                override fun onDiscoveryStarted(regType: String) {}
                override fun onServiceFound(service: NsdServiceInfo) {
                    if (service.serviceName == targetName) {
                        @Suppress("DEPRECATION")
                        mgr.resolveService(service, object : NsdManager.ResolveListener {
                            override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) {}
                            override fun onServiceResolved(info: NsdServiceInfo) {
                                val host = info.host?.hostAddress ?: return
                                connectClient("ws://$host:${info.port}")
                            }
                        })
                    }
                }
                override fun onServiceLost(service: NsdServiceInfo) {}
                override fun onDiscoveryStopped(serviceType: String) {}
                override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {}
                override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) {}
            }
            discListener = listener
            mgr.discoverServices("_pokearena._tcp.", NsdManager.PROTOCOL_DNS_SD, listener)
        } catch (_: Exception) {
        }
    }

    /**
     * Broadcasts message to all connected LAN peers (both Guest player & Big-Screen Spectators!).
     */
    fun send(rawJson: String) {
        try {
            connectedPeers.forEach { peer ->
                if (peer.isOpen) peer.send(rawJson)
            }
            client?.takeIf { it.isOpen }?.send(rawJson)
        } catch (_: Exception) {
        }
    }

    private fun registerNsdService(roomCode: String, port: Int) {
        try {
            val mgr = context.applicationContext.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return
            nsdManager = mgr
            val info = NsdServiceInfo().apply {
                serviceName = "PokeArena_$roomCode"
                serviceType = "_pokearena._tcp."
                setPort(port)
            }
            val listener = object : NsdManager.RegistrationListener {
                override fun onServiceRegistered(nsdServiceInfo: NsdServiceInfo) {}
                override fun onRegistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {}
                override fun onServiceUnregistered(arg0: NsdServiceInfo) {}
                override fun onUnregistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {}
            }
            regListener = listener
            mgr.registerService(info, NsdManager.PROTOCOL_DNS_SD, listener)
        } catch (_: Exception) {
        }
    }

    private fun getLocalIpv4Address(): String? {
        return try {
            val interfaces = NetworkInterface.getNetworkInterfaces() ?: return null
            for (ni in interfaces) {
                if (!ni.isUp || ni.isLoopback) continue
                val addrs = ni.inetAddresses
                for (addr in addrs) {
                    if (!addr.isLoopbackAddress && addr is Inet4Address) {
                        val ip = addr.hostAddress
                        if (!ip.isNullOrBlank()) return ip
                    }
                }
            }
            null
        } catch (_: Exception) {
            null
        }
    }

    fun stopAll() {
        httpRunning = false
        try { httpServerSocket?.close() } catch (_: Exception) {}
        httpServerSocket = null
        httpPort = 0

        try { regListener?.let { nsdManager?.unregisterService(it) } } catch (_: Exception) {}
        try { discListener?.let { nsdManager?.stopServiceDiscovery(it) } } catch (_: Exception) {}
        regListener = null
        discListener = null

        connectedPeers.forEach { try { it.close() } catch (_: Exception) {} }
        connectedPeers.clear()
        try { client?.close() } catch (_: Exception) {}
        client = null
        try { server?.stop(500) } catch (_: Exception) {}
        server = null
    }
}
