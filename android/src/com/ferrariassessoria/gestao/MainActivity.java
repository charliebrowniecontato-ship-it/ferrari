package com.ferrariassessoria.gestao;
import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;

public class MainActivity extends Activity {
 static final String SITE="https://ferrariassessoria.com/gestao/";
 static final int PICK=200;
 WebView web;
 ValueCallback<Uri[]> picker;
 boolean internal(Uri uri){return "https".equals(uri.getScheme())&&"ferrariassessoria.com".equalsIgnoreCase(uri.getHost())&&(uri.getPort()==-1||uri.getPort()==443)&&uri.getUserInfo()==null&&("/gestao".equals(uri.getPath())||(uri.getPath()!=null&&uri.getPath().startsWith("/gestao/")));}
 void external(Uri uri){if(uri!=null&&"https".equals(uri.getScheme()))try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}catch(ActivityNotFoundException e){android.widget.Toast.makeText(this,"Nenhum navegador disponível.",0).show();}}
 @Override public void onCreate(Bundle s){super.onCreate(s);web=new WebView(this);setContentView(web);
 WebSettings w=web.getSettings();w.setJavaScriptEnabled(true);w.setDomStorageEnabled(true);w.setAllowFileAccess(false);w.setAllowContentAccess(false);w.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
 CookieManager cm=CookieManager.getInstance();cm.setAcceptCookie(true);cm.setAcceptThirdPartyCookies(web,false);
 web.setWebViewClient(new WebViewClient(){boolean route(Uri u){if(internal(u))return false;external(u);return true;}
 @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !r.isForMainFrame()||route(r.getUrl());}
 @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return route(Uri.parse(url));}});
 web.setDownloadListener(new DownloadListener(){public void onDownloadStart(String url,String a,String b,String c,long d){external(Uri.parse(url));}});
 web.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
 if(picker!=null)picker.onReceiveValue(null);picker=cb;
 Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
 java.util.ArrayList<String> m=new java.util.ArrayList<>();for(String t:params.getAcceptTypes()){if(t!=null)for(String p:t.split(",")){p=p.trim();if(p.startsWith("image/")||p.equals("application/pdf"))m.add(p);}}
 if(m.isEmpty())m.addAll(java.util.Arrays.asList("image/*","application/pdf"));
 i.putExtra(Intent.EXTRA_MIME_TYPES,m.toArray(new String[0]));i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
 try{startActivityForResult(i,PICK);}catch(ActivityNotFoundException e){picker=null;cb.onReceiveValue(null);}return true; }});
 if(s==null||web.restoreState(s)==null)web.loadUrl(SITE);
 }
 @Override protected void onActivityResult(int r,int c,Intent i){super.onActivityResult(r,c,i);if(r==PICK&&picker!=null){Uri[] out=null;if(c==RESULT_OK&&i!=null){if(i.getClipData()!=null){java.util.ArrayList<Uri> parts=new java.util.ArrayList<>();for(int k=0;k<i.getClipData().getItemCount();k++){Uri u=i.getClipData().getItemAt(k).getUri();if(u!=null&&"content".equals(u.getScheme()))parts.add(u);}out=parts.toArray(new Uri[0]);}else if(i.getData()!=null&&"content".equals(i.getData().getScheme()))out=new Uri[]{i.getData()};}ValueCallback<Uri[]> cb=picker;picker=null;cb.onReceiveValue(out);}}
 @Override protected void onSaveInstanceState(Bundle b){web.saveState(b);super.onSaveInstanceState(b);}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onPause(){CookieManager.getInstance().flush();super.onPause();}
 @Override protected void onDestroy(){if(picker!=null){picker.onReceiveValue(null);picker=null;}super.onDestroy();}
}
