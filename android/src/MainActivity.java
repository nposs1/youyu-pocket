package app.youyu.pocket;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public final class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private String pendingExport;

    private static final int IMPORT=11, EXPORT=12;
    private static final String BASE="https://appassets.androidplatform.net/";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            FrameLayout container=new FrameLayout(this);
            web=new WebView(this);
            container.setBackgroundColor(0xff163c9f);
            container.addView(web,new FrameLayout.LayoutParams(-1,-1));
            setContentView(container);
            if(android.os.Build.VERSION.SDK_INT>=35){
                container.setOnApplyWindowInsetsListener((v,insets)->{
                    Insets bounds=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                    v.setPadding(bounds.left,bounds.top,bounds.right,bounds.bottom);
                    return WindowInsets.CONSUMED;
                });
                container.requestApplyInsets();
            }
            WebSettings settings=web.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(true);
            settings.setBlockNetworkLoads(true);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            settings.setJavaScriptCanOpenWindowsAutomatically(false);
            settings.setSupportMultipleWindows(false);
            if(android.os.Build.VERSION.SDK_INT>=33)settings.setAlgorithmicDarkeningAllowed(false);
            web.setOverScrollMode(View.OVER_SCROLL_NEVER);
            web.setWebViewClient(new WebViewClient(){
                @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){return true;}
                @Override public void onPageFinished(WebView v,String url){
                    v.evaluateJavascript("typeof window.youyuBack==='function'||!!document.getElementById('root').firstChild",result->{
                        if("false".equals(result)&&!isFinishing())new AlertDialog.Builder(MainActivity.this)
                        .setMessage("记账页面未能加载，请更新 Android 系统 WebView 后再试。")
                        .setPositiveButton("知道了",null).show();
                    });
                }
            });
            web.addJavascriptInterface(new ExportBridge(),"YouyuAndroid");
            web.setWebChromeClient(new WebChromeClient(){
                @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                    if(chooser!=null)chooser.onReceiveValue(null);
                    chooser=cb;
                    Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                    try{startActivityForResult(intent,IMPORT);}
                    catch(Exception e){chooser=null;cb.onReceiveValue(null);notifyUser("无法打开文件选择器");}
                    return true;
                }
            });
            StringBuilder html=new StringBuilder();
            try(Reader in=new InputStreamReader(getAssets().open("index.html"),StandardCharsets.UTF_8)){
                char[] buffer=new char[8192];int n;
                while((n=in.read(buffer))!=-1)html.append(buffer,0,n);
            }
            String action=shortcut(getIntent());
            web.loadDataWithBaseURL(BASE+(action.length()>0?"?action="+action:""),html.toString(),"text/html","utf-8",null);
        } catch(Exception e){
            new AlertDialog.Builder(this).setMessage("启动失败，请检查系统 WebView 是否可用。")
                .setPositiveButton("关闭",(dialog,which)->finish()).show();
        }
    }
    private String shortcut(Intent intent){
        if("app.youyu.pocket.RECORD".equals(intent.getAction()))return "record";
        if("app.youyu.pocket.DETAILS".equals(intent.getAction()))return "details";
        return "";
    }
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        String action=shortcut(intent);
        if(!action.isEmpty()&&web!=null)web.evaluateJavascript("window.youyuShortcut&&window.youyuShortcut('"+action+"')",null);
    }
    @Override public void onBackPressed(){
        if(web==null){finish();return;}
        web.evaluateJavascript("window.youyuBack&&window.youyuBack()",result->{
            if(!"true".equals(result))moveTaskToBack(true);
        });
    }
    private void notifyUser(String message){Toast.makeText(this,message,Toast.LENGTH_LONG).show();}
    @Override public void onConfigurationChanged(Configuration c){
        super.onConfigurationChanged(c);
        if(web!=null)web.evaluateJavascript("window.dispatchEvent(new Event('nightchange'))",null);
    }
    public final class ExportBridge {
        @JavascriptInterface public boolean night(){
            return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;
        }
        @JavascriptInterface public void exportBackup(String text){
            if(text==null||text.length()>3600000||!text.startsWith("{"))return;
            runOnUiThread(()->{
                if(pendingExport!=null||isFinishing())return;
                pendingExport=text;
                String date=new SimpleDateFormat("yyyy-MM-dd-HHmm",Locale.ROOT).format(new Date());
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE,"有余记账-"+date+".json");
                try{startActivityForResult(intent,EXPORT);}
                catch(Exception e){pendingExport=null;notifyUser("无法打开文件选择器");}
            });
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(request==IMPORT&&chooser!=null){
            ValueCallback<Uri[]> target=chooser;chooser=null;
            target.onReceiveValue(uri==null?null:new Uri[]{uri});
        }
        if(request==EXPORT){
            final String content=pendingExport;pendingExport=null;
            if(uri==null)return;
            if(content==null){notifyUser("请重新导出备份");return;}
            final Uri target=uri;
            new Thread(()->{
                try{
                    try(OutputStream out=getContentResolver().openOutputStream(target,"wt")){
                        if(out==null)throw new IOException();
                        out.write(content.getBytes(StandardCharsets.UTF_8));
                    }
                    runOnUiThread(()->notifyUser("备份已导出"));
                }catch(Exception e){runOnUiThread(()->notifyUser("导出失败，请选择其他存储位置重试"));}
            }).start();
        }
    }
    @Override public void onDestroy(){
        if(chooser!=null)chooser.onReceiveValue(null);
        if(web!=null){web.removeJavascriptInterface("YouyuAndroid");web.destroy();}
        super.onDestroy();
    }
}
