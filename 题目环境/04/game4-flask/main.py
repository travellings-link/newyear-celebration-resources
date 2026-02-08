from flask import Flask, request, send_file, Response
import requests
from urllib.parse import urljoin
import os

app = Flask(__name__)

# 后端API地址
BACKEND_URL = "http://localhost:6543"
# 静态文件目录
STATIC_DIR = "/www/wwwroot/game4-flask"

@app.route('/')
def index():
    """首页，返回index.html"""
    index_path = os.path.join(STATIC_DIR, "index.html")
    if os.path.exists(index_path):
        return send_file(index_path)
    else:
        return "Index file not found", 404

@app.route('/index.html')
def index_html():
    """直接访问index.html"""
    return index()

@app.route('/api/getQuestion', methods=['GET', 'POST', 'OPTIONS'])
def proxy_get_question():
    """代理到后端的/getQuestion接口"""
    return proxy_request('getQuestion')

@app.route('/api/submitAnswer', methods=['GET', 'POST', 'OPTIONS'])
def proxy_submit_answer():
    """代理到后端的/submitAnswer接口"""
    return proxy_request('submitAnswer')

def proxy_request(endpoint):
    """通用的代理请求函数"""
    # 构建目标URL
    target_url = urljoin(BACKEND_URL, f"/{endpoint}")
    
    # 获取原始请求的方法、头部和数据
    method = request.method
    headers = {key: value for key, value in request.headers if key.lower() != 'host'}
    
    # 处理CORS预检请求
    if method == 'OPTIONS':
        resp = Response()
        resp.headers['Access-Control-Allow-Origin'] = '*'
        resp.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
        resp.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
        return resp
    
    # 准备请求数据
    data = request.get_data()
    params = request.args
    
    try:
        # 转发请求到后端
        if method == 'GET':
            response = requests.get(
                target_url,
                params=params,
                timeout=30
            )
        elif method == 'POST':
            response = requests.post(
                target_url,
                params=params,
                data=data,
                timeout=30
            )
        else:
            return f"Method {method} not supported", 405
        
        # 返回后端响应
        flask_response = Response(
            response.content,
            status=response.status_code,
            headers=dict(response.headers)
        )
        
        # 添加CORS头部
        
        return flask_response
        
    except requests.exceptions.Timeout:
        return "Backend timeout", 504
    except requests.exceptions.ConnectionError:
        return "Cannot connect to backend", 502
    except Exception as e:
        return f"Proxy error: {str(e)}", 500

@app.route('/<path:filename>')
def static_files(filename):
    """处理静态文件请求"""
    file_path = os.path.join(STATIC_DIR, filename)
    
    # 安全检查：确保文件在静态目录内
    if not os.path.abspath(file_path).startswith(os.path.abspath(STATIC_DIR)):
        return "Access denied", 403
    
    # 检查文件是否存在
    if os.path.exists(file_path) and os.path.isfile(file_path):
        return send_file(file_path)
    else:
        # 如果文件不存在，返回404页面
        error_path = os.path.join(STATIC_DIR, "404.html")
        if os.path.exists(error_path):
            return send_file(error_path), 404
        else:
            return f"File {filename} not found", 404

if __name__ == '__main__':
    # 在生产环境中使用gunicorn，开发环境可以这样运行
    app.run(host='0.0.0.0', port=6200, debug=False)
